import { createHash } from "node:crypto";
import type { ConfigurationPgPool } from "../operations/configuration-postgres.js";
import { parsePlatformContext, samePlatformContext, snapshotProtocolJson, type PlatformContext } from "../platform/transport.js";
import { ProbeError, type ProbeDefinition } from "./probes.js";
export interface ProbeBudgetPolicy {readonly revision:string;readonly maximumAttempts:number;readonly windowSeconds:number}
export interface ProbeBudgetBinding {
  /** Trusted live authority resolves the fixed product/plane partition and current subject. */
  current(definition:ProbeDefinition):Promise<{readonly context:PlatformContext;readonly subject:string;readonly policy:ProbeBudgetPolicy}>;
}
const schemaName=(v:string)=>{if(!/^[a-z][a-z0-9_]{0,62}$/.test(v))throw new ProbeError("invalid_input");return '"'+v+'"';};
export function probeBudgetSchemaSql(schema:string){const s=schemaName(schema);return `CREATE SCHEMA IF NOT EXISTS ${s};
CREATE TABLE IF NOT EXISTS ${s}.probe_budget (
 partition text NOT NULL, scope_key text NOT NULL, subject text NOT NULL, definition text NOT NULL,
 window_start bigint NOT NULL, policy_revision text NOT NULL, attempts integer NOT NULL CHECK(attempts>=0),
 PRIMARY KEY(partition,scope_key,subject,definition,window_start)
);
CREATE TABLE IF NOT EXISTS ${s}.probe_budget_attempt (
 partition text NOT NULL, scope_key text NOT NULL, subject text NOT NULL, definition text NOT NULL,
 request_id text NOT NULL, window_start bigint NOT NULL, granted boolean NOT NULL, authority_fingerprint text, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(partition,scope_key,subject,definition,request_id)
);
ALTER TABLE ${s}.probe_budget_attempt ADD COLUMN IF NOT EXISTS authority_fingerprint text;`;}
/** Attempt budget is never released on timeout or ambiguous execution. No free retry by new ID. */
export function createPostgresProbeBudget(pool:ConfigurationPgPool,schema:string,binding:ProbeBudgetBinding,clock:()=>number=Date.now){
  const s=schemaName(schema);
  return Object.freeze({async permit(definition:ProbeDefinition,requestId:string):Promise<boolean>{
    if(! /^[A-Za-z0-9_-]{8,128}$/.test(requestId))throw new ProbeError("invalid_input");
    const resolved=snapshotProtocolJson(await binding.current(definition),8192) as Awaited<ReturnType<ProbeBudgetBinding["current"]>>,context=parsePlatformContext(resolved.context),subject=resolved.subject,policy={...resolved.policy};
    if(typeof subject!=="string"||!subject.length||subject.length>512||/[\u0000-\u001f]/.test(subject)||typeof policy.revision!=="string"||!policy.revision.length||policy.revision.length>128||/[\u0000-\u001f]/.test(policy.revision)||!Number.isSafeInteger(policy.maximumAttempts)||policy.maximumAttempts<0||policy.maximumAttempts>100000||!Number.isSafeInteger(policy.windowSeconds)||policy.windowSeconds<60||policy.windowSeconds>2678400)throw new ProbeError("denied");
    const now=clock();if(!Number.isFinite(now)||now<0)throw new ProbeError("unavailable");
    const window=Math.floor(now/1000/policy.windowSeconds)*policy.windowSeconds,scope=[context.partition,context.scopeKey,subject,definition.id];
    const fingerprint=createHash("sha256").update(JSON.stringify([definition.id,definition.revision,context,subject,policy.revision,policy.maximumAttempts,policy.windowSeconds,window])).digest("hex");
    const unchanged=async()=>{const after=snapshotProtocolJson(await binding.current(definition),8192) as typeof resolved;
      if(!samePlatformContext(parsePlatformContext(after.context),context)||after.subject!==subject||after.policy.revision!==policy.revision||after.policy.maximumAttempts!==policy.maximumAttempts||after.policy.windowSeconds!==policy.windowSeconds)throw new ProbeError("conflict");
    };
    const lock=createHash("sha256").update(JSON.stringify(scope)).digest("hex"),db=await pool.connect();let committing=false;
    try{
      await db.query("BEGIN");await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,20261210))",[lock]);
      const old=(await db.query(`SELECT granted,authority_fingerprint FROM ${s}.probe_budget_attempt WHERE partition=$1 AND scope_key=$2 AND subject=$3 AND definition=$4 AND request_id=$5`,[...scope,requestId])).rows[0];
      if(old){if(typeof old.granted!=="boolean")throw new ProbeError("unavailable");if(old.authority_fingerprint!==fingerprint)throw new ProbeError("conflict");await unchanged();committing=true;await db.query("COMMIT");return old.granted;}
      const current=(await db.query(`SELECT attempts FROM ${s}.probe_budget WHERE partition=$1 AND scope_key=$2 AND subject=$3 AND definition=$4 AND window_start=$5 FOR UPDATE`,[...scope,window])).rows[0];
      const attempts=current?Number(current.attempts):0;if(!Number.isSafeInteger(attempts)||attempts<0)throw new ProbeError("unavailable");
      const granted=attempts<policy.maximumAttempts;
      if(granted)await db.query(`INSERT INTO ${s}.probe_budget AS budget(partition,scope_key,subject,definition,window_start,policy_revision,attempts) VALUES($1,$2,$3,$4,$5,$6,1) ON CONFLICT(partition,scope_key,subject,definition,window_start) DO UPDATE SET attempts=budget.attempts+1,policy_revision=EXCLUDED.policy_revision`,[...scope,window,policy.revision]);
      await db.query(`INSERT INTO ${s}.probe_budget_attempt(partition,scope_key,subject,definition,request_id,window_start,granted,authority_fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[...scope,requestId,window,granted,fingerprint]);
      // Recheck actor/scope before committing the attempt; a changed context is never borrowed.
      await unchanged();
      committing=true;await db.query("COMMIT");return granted;
    }catch(error){if(!committing)await db.query("ROLLBACK").catch(()=>{});if(error instanceof ProbeError)throw error;throw new ProbeError("unavailable");}
    finally{db.release();}
  }});
}
