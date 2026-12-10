import type { ConfigurationPgPool } from "../operations/configuration-postgres.js";
import { samePlatformContext, type PlatformContext } from "../platform/transport.js";
import { ProbeError, parseProbeReceipt, type ProbeReceipt, type ProbeStore } from "./probes.js";
const schemaName=(value:string)=>{if(!/^[a-z][a-z0-9_]{0,62}$/.test(value))throw new ProbeError("invalid_input");return '"'+value+'"';};
const receipt = parseProbeReceipt;
export function probeSchemaSql(schema:string):string{
  const s=schemaName(schema);
  return `CREATE SCHEMA IF NOT EXISTS ${s};
CREATE TABLE IF NOT EXISTS ${s}.probe_receipt (
 id uuid PRIMARY KEY, partition text NOT NULL, scope_key text NOT NULL, generation bigint NOT NULL CHECK(generation>=1),
 definition text NOT NULL, subject text NOT NULL, request_id text NOT NULL, fingerprint text NOT NULL,
 state text NOT NULL CHECK(state IN ('reserved','running','succeeded','failed','unknown','receipt_pending')),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(partition,scope_key,generation,definition,subject,request_id)
);
CREATE INDEX IF NOT EXISTS probe_recovery_pending ON ${s}.probe_receipt(partition,state,updated_at);`;
}
/** No automatic re-execution after a process crash; recovery uses authoritative reconciliation. */
export function createPostgresProbeStore(pool:ConfigurationPgPool,schema:string):ProbeStore{
  const s=schemaName(schema);
  return Object.freeze<ProbeStore>({
    async reserve(raw){
      const input=receipt(raw);if(input.state!=="reserved")throw new ProbeError("invalid_input");
      const db=await pool.connect();try{
        const inserted=await db.query(`INSERT INTO ${s}.probe_receipt(id,partition,scope_key,generation,definition,subject,request_id,fingerprint,state,payload) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb) ON CONFLICT(partition,scope_key,generation,definition,subject,request_id) DO NOTHING RETURNING payload`,[input.id,input.context.partition,input.context.scopeKey,input.context.generation,input.definition,input.subject,input.requestId,input.fingerprint,input.state,JSON.stringify(input)]);
        if(inserted.rows[0])return Object.freeze({created:true,receipt:receipt(inserted.rows[0].payload)});
        const row=(await db.query(`SELECT payload FROM ${s}.probe_receipt WHERE partition=$1 AND scope_key=$2 AND generation=$3 AND definition=$4 AND subject=$5 AND request_id=$6`,[input.context.partition,input.context.scopeKey,input.context.generation,input.definition,input.subject,input.requestId])).rows[0];if(!row)throw new ProbeError("unavailable");
        return Object.freeze({created:false,receipt:receipt(row.payload)});
      }finally{db.release();}
    },
    async transition(id,context,expected,raw,prior){
      const next=receipt(raw),previous=receipt(prior);
      if(previous.id!==id||previous.state!==expected||previous.fingerprint!==next.fingerprint||previous.definition!==next.definition||previous.definitionRevision!==next.definitionRevision||previous.startedAt!==next.startedAt||previous.stage!==next.stage||previous.subject!==next.subject||previous.requestId!==next.requestId||!samePlatformContext(previous.context,context))throw new ProbeError("conflict");
      const edges:Readonly<Record<string,readonly string[]>>={reserved:["running","failed","unknown"],running:["succeeded","failed","unknown","receipt_pending"],unknown:["succeeded","failed","unknown","receipt_pending"],receipt_pending:["succeeded","failed","unknown","receipt_pending"]};
      if(!edges[expected]?.includes(next.state)||!samePlatformContext(context,next.context))throw new ProbeError("conflict");
      if(next.id!==id||next.context.partition!==context.partition||next.context.scopeKey!==context.scopeKey||next.context.generation!==context.generation)throw new ProbeError("conflict");
      const db=await pool.connect();try{const r=await db.query(`UPDATE ${s}.probe_receipt SET state=$6,payload=$7::jsonb,updated_at=now() WHERE id=$1 AND partition=$2 AND scope_key=$3 AND generation=$4 AND state=$5 AND fingerprint=$8 AND subject=$9 AND request_id=$10 AND payload->'context'=$11::jsonb AND definition=$12 AND payload=$13::jsonb`,[id,context.partition,context.scopeKey,context.generation,expected,next.state,JSON.stringify(next),next.fingerprint,next.subject,next.requestId,JSON.stringify(context),next.definition,JSON.stringify(previous)]);return r.rowCount===1;}finally{db.release();}
    },
    async read(id:string,context:PlatformContext){const db=await pool.connect();try{const row=(await db.query(`SELECT payload FROM ${s}.probe_receipt WHERE id=$1 AND partition=$2 AND scope_key=$3 AND generation=$4`,[id,context.partition,context.scopeKey,context.generation])).rows[0];if(!row)return null;const parsed=receipt(row.payload);return samePlatformContext(parsed.context,context)?parsed:null;}finally{db.release();}},
    async latest(context,definition,subject){
      const db=await pool.connect();try{
        const row=(await db.query(`SELECT payload FROM ${s}.probe_receipt WHERE partition=$1 AND scope_key=$2 AND generation=$3 AND definition=$4 AND subject=$5 AND payload->'context'=$6::jsonb ORDER BY (payload->>'startedAt')::timestamptz DESC,id DESC LIMIT 1`,[context.partition,context.scopeKey,context.generation,definition,subject,JSON.stringify(context)])).rows[0];
        if(!row)return null;const parsed=receipt(row.payload);if(!samePlatformContext(parsed.context,context)||parsed.definition!==definition||parsed.subject!==subject)throw new ProbeError("unavailable");return parsed;
      }finally{db.release();}
    },
    async findRequest(context,definition,subject,requestId){
      const db=await pool.connect();try{
        const row=(await db.query(`SELECT payload FROM ${s}.probe_receipt WHERE partition=$1 AND scope_key=$2 AND generation=$3 AND definition=$4 AND subject=$5 AND request_id=$6 AND payload->'context'=$7::jsonb`,[context.partition,context.scopeKey,context.generation,definition,subject,requestId,JSON.stringify(context)])).rows[0];
        if(!row)return null;const parsed=receipt(row.payload);if(!samePlatformContext(parsed.context,context)||parsed.definition!==definition||parsed.subject!==subject||parsed.requestId!==requestId)throw new ProbeError("unavailable");return parsed;
      }finally{db.release();}
    },
  });
}

/** Trusted maintenance worker only. Never resumes a crashed executor or releases its budget.
 * At least ten minutes exceeds the maximum five-minute probe timeout plus persistence margin.
 * A running external operation can still finish later: UNKNOWN does not assert it was cancelled.
 */
export function createPostgresProbeRecovery(pool:ConfigurationPgPool,schema:string){
  const s=schemaName(schema);
  return Object.freeze({async markAbandoned(partition:string,olderThanMs=600000,limit=100):Promise<{readonly markedUnknown:number}>{
    if(typeof partition!=="string"||!partition.length||partition.length>512||/[\u0000-\u0020]/.test(partition)||!Number.isSafeInteger(olderThanMs)||olderThanMs<600000||olderThanMs>30*86400000||!Number.isSafeInteger(limit)||limit<1||limit>500)throw new ProbeError("invalid_input");
    const db=await pool.connect();
    try{
      await db.query("BEGIN");
      const rows=await db.query(`SELECT id,state,payload FROM ${s}.probe_receipt WHERE partition=$1 AND state IN ('reserved','running') AND updated_at < now()-($2::bigint * interval '1 millisecond') ORDER BY updated_at,id LIMIT $3 FOR UPDATE SKIP LOCKED`,[partition,olderThanMs,limit]);
      for(const row of rows.rows){
        const previous=receipt(row.payload);
        if(previous.id!==row.id||previous.context.partition!==partition||previous.state!==row.state||!["reserved","running"].includes(previous.state))throw new ProbeError("unavailable");
        const next=receipt({...previous,state:"unknown",observedAt:new Date().toISOString(),evidence:{outcome:"unknown",code:"executor_abandoned",references:{}}});
        const updated=await db.query(`UPDATE ${s}.probe_receipt SET state='unknown',payload=$2::jsonb,updated_at=now() WHERE id=$1 AND payload=$3::jsonb`,[previous.id,JSON.stringify(next),JSON.stringify(previous)]);
        if(updated.rowCount!==1)throw new ProbeError("conflict");
      }
      await db.query("COMMIT");return Object.freeze({markedUnknown:rows.rows.length});
    }catch(error){await db.query("ROLLBACK").catch(()=>{});if(error instanceof ProbeError)throw error;throw new ProbeError("unavailable");}
    finally{db.release();}
  }});
}
