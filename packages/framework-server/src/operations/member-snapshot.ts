import { createHash } from "node:crypto";
import type { ConfigurationPgPool } from "./configuration-postgres.js";
import type { createWorkforceDirectory } from "../platform/workforce.js";
import { parsePlatformContext, samePlatformContext, snapshotProtocolJson, type PlatformContext } from "../platform/transport.js";
import { ProductRoleError } from "./roles.js";

export interface MemberSnapshotHost {
  current():Promise<PlatformContext>;
  /** Client bound to this exact verified product/employee context. */
  directory(context:PlatformContext):Promise<ReturnType<typeof createWorkforceDirectory>>;
}
const schemaName=(v:string)=>{if(!/^[a-z][a-z0-9_]{0,62}$/.test(v))throw new ProductRoleError("invalid_input");return '"'+v+'"';};
/** Reviewed migration text only. No startup DDL or automatic worker schedule. */
export function memberSnapshotSchemaSql(schema:string){const s=schemaName(schema);return `CREATE SCHEMA IF NOT EXISTS ${s};
CREATE TABLE IF NOT EXISTS ${s}.product_member_snapshot (
 partition text PRIMARY KEY, platform_revision bigint NOT NULL CHECK(platform_revision>=0),
 fingerprint text NOT NULL, subjects jsonb NOT NULL CHECK(jsonb_typeof(subjects)='array'),
 observed_at timestamptz NOT NULL DEFAULT now()
);`;}
/** Complete qualification mirror only. It never grants local roles or creates platform membership.
 * Revocation takes effect through LIVE qualification, never by trusting this mirror alone.
 * Partial/failed pagination leaves the previous snapshot untouched; no absence inference then.
 */
export function createPostgresMemberSynchronizer(pool:ConfigurationPgPool,schema:string,host:MemberSnapshotHost){
  const s=schemaName(schema);
  return Object.freeze({async synchronize(maxPages=100){
    const context=parsePlatformContext(await host.current());if(context.plane!=="workforce")throw new ProductRoleError("denied");
    const directory=await host.directory(context),raw=await directory.members(maxPages);
    const snapshot=snapshotProtocolJson(raw,4*1024*1024) as typeof raw;
    if(snapshot.complete!==true||! /^(0|[1-9][0-9]{0,18})$/.test(snapshot.revision)||BigInt(snapshot.revision)>9223372036854775807n||!Array.isArray(snapshot.items)||snapshot.items.length>5000)throw new ProductRoleError("unavailable");
    // Store qualification references only; do not mirror display names or platform owner power.
    if(snapshot.items.some(m=>!m||typeof m.effective!=="boolean"||typeof m.subject!=="string"||! /^opr_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(m.subject)))throw new ProductRoleError("unavailable");
    const subjects=snapshot.items.filter(m=>m.effective).map(m=>m.subject).sort();
    if(new Set(snapshot.items.map(m=>m.subject)).size!==snapshot.items.length||subjects.some(v=>! /^opr_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v)))throw new ProductRoleError("unavailable");
    const fingerprint=createHash("sha256").update(JSON.stringify(subjects)).digest("hex");
    const db=await pool.connect();let committing=false;
    try{
      await db.query("BEGIN");
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,20261212))",[JSON.stringify([schema,context.partition,"member-snapshot"])]);
      const previous=(await db.query(`SELECT platform_revision,fingerprint,subjects FROM ${s}.product_member_snapshot WHERE partition=$1`,[context.partition])).rows[0];
      if(previous){
        if(! /^(0|[1-9][0-9]{0,18})$/.test(String(previous.platform_revision)))throw new ProductRoleError("unavailable");
        if(BigInt(String(previous.platform_revision))>BigInt(snapshot.revision))throw new ProductRoleError("conflict");
        if(String(previous.platform_revision)===snapshot.revision&&previous.fingerprint!==fingerprint)throw new ProductRoleError("conflict");
      }
      // Recheck both live admission revision and binding before replacing the COMPLETE snapshot.
      const access=await directory.access();
      if(!access.authorized||access.role!=="owner"||access.revision!==snapshot.revision||!samePlatformContext(context,parsePlatformContext(await host.current())))throw new ProductRoleError("conflict");
      await db.query(`INSERT INTO ${s}.product_member_snapshot(partition,platform_revision,fingerprint,subjects) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(partition) DO UPDATE SET platform_revision=EXCLUDED.platform_revision,fingerprint=EXCLUDED.fingerprint,subjects=EXCLUDED.subjects,observed_at=now()`,[context.partition,snapshot.revision,fingerprint,JSON.stringify(subjects)]);
      committing=true;await db.query("COMMIT");
      return Object.freeze({revision:snapshot.revision,members:subjects.length,changed:previous?.fingerprint!==fingerprint});
    }catch(error){if(!committing)await db.query("ROLLBACK").catch(()=>{});if(error instanceof ProductRoleError)throw error;throw new ProductRoleError(committing?"unknown_outcome":"unavailable");}
    finally{db.release();}
  }});
}
