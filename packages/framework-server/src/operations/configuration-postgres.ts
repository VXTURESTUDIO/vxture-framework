import { ConfigurationError, type ConfigurationLayer, type ConfigurationValues } from "@vxturestudio/app-framework/contracts";
import type { ConfigurationStore, ConfigurationTarget, ConfigurationTransaction, ConfigurationVersion } from "./configuration.js";
export interface ConfigurationPgConnection {
  query(sql:string,parameters?:readonly unknown[]):Promise<{readonly rows:readonly Record<string,unknown>[];readonly rowCount:number|null}>;
  release():void;
}
export interface ConfigurationPgPool { connect():Promise<ConfigurationPgConnection> }
const name=(value:string)=>{if(!/^[a-z][a-z0-9_]{0,62}$/.test(value))throw new ConfigurationError("invalid_schema");return '"'+value+'"';};
function values(raw:unknown):ConfigurationValues{if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new ConfigurationError("unavailable");return raw as ConfigurationValues;}
function integer(raw:unknown):number{const n=typeof raw==="string"&&/^(0|[1-9][0-9]*)$/.test(raw)?Number(raw):raw;if(!Number.isSafeInteger(n)||Number(n)<0)throw new ConfigurationError("unavailable");return Number(n);}
function timestamp(raw:unknown):string{const time=raw instanceof Date?raw.toISOString():raw;if(typeof time!=="string"||!Number.isFinite(Date.parse(time)))throw new ConfigurationError("unavailable");return time;}
function version(r:Record<string,unknown>):ConfigurationVersion{
  if(typeof r.level!=="string"||typeof r.scope!=="string"||typeof r.schema_revision!=="string"||typeof r.created_by!=="string"||typeof r.note!=="string")throw new ConfigurationError("unavailable");
  return Object.freeze({level:r.level,scope:r.scope,revision:integer(r.revision),values:values(r.values),schemaRevision:r.schema_revision,createdAt:timestamp(r.created_at),createdBy:r.created_by,note:r.note,restoredFrom:r.restored_from===null?null:integer(r.restored_from)});
}
/** DDL is returned for the product's reviewed migration pipeline; never executed on startup. */
export function configurationSchemaSql(schema:string):string{
  const s=name(schema);
  return `CREATE SCHEMA IF NOT EXISTS ${s};
CREATE TABLE IF NOT EXISTS ${s}.config_profile (
 partition text NOT NULL, level text NOT NULL, scope text NOT NULL, revision bigint NOT NULL CHECK(revision>=1),
 values jsonb NOT NULL CHECK(jsonb_typeof(values)='object'), PRIMARY KEY(partition,level,scope)
);
CREATE TABLE IF NOT EXISTS ${s}.config_version (
 partition text NOT NULL, level text NOT NULL, scope text NOT NULL, revision bigint NOT NULL CHECK(revision>=1),
 values jsonb NOT NULL CHECK(jsonb_typeof(values)='object'), schema_revision text NOT NULL,
 created_at timestamptz NOT NULL, created_by text NOT NULL, note text NOT NULL, restored_from bigint,
 request_id text NOT NULL, request_hash text NOT NULL, authority_stamp text NOT NULL,
 PRIMARY KEY(partition,level,scope,revision), UNIQUE(partition,created_by,request_id)
);
CREATE TABLE IF NOT EXISTS ${s}.config_preview (
 partition text NOT NULL, level text NOT NULL, scope text NOT NULL, token uuid NOT NULL,
 fingerprint text NOT NULL, subject text NOT NULL, expires_at timestamptz NOT NULL,
 PRIMARY KEY(partition,token)
);
CREATE INDEX IF NOT EXISTS config_preview_expiry ON ${s}.config_preview(expires_at);
CREATE TABLE IF NOT EXISTS ${s}.config_audit_outbox (
 partition text NOT NULL, level text NOT NULL, scope text NOT NULL, revision bigint NOT NULL,
 subject text NOT NULL, request_id text NOT NULL, authority_stamp text NOT NULL, created_at timestamptz NOT NULL,
 plane text NOT NULL DEFAULT 'workforce' CHECK(plane IN ('customer','workforce')),
 PRIMARY KEY(partition,level,scope,revision)
);
ALTER TABLE ${s}.config_audit_outbox ADD COLUMN IF NOT EXISTS plane text NOT NULL DEFAULT 'workforce' CHECK(plane IN ('customer','workforce'));`;
}
/** Host resolves resource ancestry; it never implements preview/CAS/version SQL. */
export function createPostgresConfigurationStore(pool:ConfigurationPgPool,schema:string,precedence:(target:ConfigurationTarget)=>Promise<readonly ConfigurationTarget[]>):ConfigurationStore{
  const s=name(schema);
  return Object.freeze({async transaction<T>(partition:string,work:(tx:ConfigurationTransaction)=>Promise<T>):Promise<T>{
    if(!partition||partition.length>512)throw new ConfigurationError("denied");
    const db=await pool.connect();let committing=false;
    try{
      await db.query("BEGIN");
      // All parents and dependents in this deployment/plane partition share the fence.
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 20261210))",[JSON.stringify([schema,partition])]);
      const current=async(t:ConfigurationTarget):Promise<ConfigurationLayer|null>=>{
        const r=(await db.query(`SELECT revision,values FROM ${s}.config_profile WHERE partition=$1 AND level=$2 AND scope=$3`,[partition,t.level,t.scope])).rows[0];
        return r?Object.freeze({...t,revision:integer(r.revision),values:values(r.values)}):null;
      };
      const tx:ConfigurationTransaction={
        async lock(){},current,
        async layers(t){const chain=await precedence(t);if(!Array.isArray(chain)||chain.length>100||chain.filter(c=>c.level===t.level&&c.scope===t.scope).length!==1)throw new ConfigurationError("unavailable");
          const layers:ConfigurationLayer[]=[];for(const c of chain){const row=await current(c);layers.push(row??{...c,revision:0,values:{}});}return Object.freeze(layers);},
        async history(t,before,limit){const rows=await db.query(`SELECT * FROM ${s}.config_version WHERE partition=$1 AND level=$2 AND scope=$3 AND ($4::bigint IS NULL OR revision<$4) ORDER BY revision DESC LIMIT $5`,[partition,t.level,t.scope,before,limit]);return Object.freeze(rows.rows.map(version));},
        async version(t,revision){const row=(await db.query(`SELECT * FROM ${s}.config_version WHERE partition=$1 AND level=$2 AND scope=$3 AND revision=$4`,[partition,t.level,t.scope,revision])).rows[0];return row?version(row):null;},
        async savePreview(t,p){await db.query(`DELETE FROM ${s}.config_preview WHERE partition=$1 AND expires_at<now()`,[partition]);await db.query(`INSERT INTO ${s}.config_preview(partition,level,scope,token,fingerprint,subject,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7)`,[partition,t.level,t.scope,p.token,p.fingerprint,p.subject,new Date(p.expiresAt).toISOString()]);},
        async preview(t,token){const row=(await db.query(`SELECT fingerprint,subject,expires_at FROM ${s}.config_preview WHERE partition=$1 AND level=$2 AND scope=$3 AND token=$4`,[partition,t.level,t.scope,token])).rows[0];if(!row)return null;if(typeof row.fingerprint!=="string"||typeof row.subject!=="string")throw new ConfigurationError("unavailable");return {token,fingerprint:row.fingerprint,subject:row.subject,expiresAt:Date.parse(timestamp(row.expires_at))};},
        async receipt(subject,requestId){const row=(await db.query(`SELECT request_hash,revision,created_at FROM ${s}.config_version WHERE partition=$1 AND created_by=$2 AND request_id=$3`,[partition,subject,requestId])).rows[0];if(!row)return null;if(typeof row.request_hash!=="string")throw new ConfigurationError("unavailable");return {requestHash:row.request_hash,revision:integer(row.revision),recordedAt:timestamp(row.created_at)};},
        async commit(input){
          const {target:t,version:v}=input;
          if(v.revision!==input.expectedRevision+1||v.level!==t.level||v.scope!==t.scope||v.createdBy!==input.subject)throw new ConfigurationError("conflict");
          if(input.expectedRevision===0){const result=await db.query(`INSERT INTO ${s}.config_profile(partition,level,scope,revision,values) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING`,[partition,t.level,t.scope,v.revision,JSON.stringify(v.values)]);if(result.rowCount!==1)throw new ConfigurationError("conflict");}
          else{const result=await db.query(`UPDATE ${s}.config_profile SET revision=$4,values=$5::jsonb WHERE partition=$1 AND level=$2 AND scope=$3 AND revision=$6`,[partition,t.level,t.scope,v.revision,JSON.stringify(v.values),input.expectedRevision]);if(result.rowCount!==1)throw new ConfigurationError("conflict");}
          await db.query(`INSERT INTO ${s}.config_version(partition,level,scope,revision,values,schema_revision,created_at,created_by,note,restored_from,request_id,request_hash,authority_stamp) VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13)`,[partition,t.level,t.scope,v.revision,JSON.stringify(v.values),v.schemaRevision,v.createdAt,v.createdBy,v.note,v.restoredFrom,input.requestId,input.requestHash,input.authorityStamp]);
          await db.query(`INSERT INTO ${s}.config_audit_outbox(partition,level,scope,revision,subject,request_id,authority_stamp,created_at,plane) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[partition,t.level,t.scope,v.revision,input.subject,input.requestId,input.authorityStamp,v.createdAt,input.plane??"workforce"]);
          await db.query(`DELETE FROM ${s}.config_preview WHERE partition=$1 AND level=$2 AND scope=$3`,[partition,t.level,t.scope]);
        },
      };
      const result=await work(tx);committing=true;await db.query("COMMIT");return result;
    }catch(error){if(!committing)await db.query("ROLLBACK").catch(()=>{});if(error instanceof ConfigurationError)throw error;throw new ConfigurationError(committing?"unknown_outcome":"unavailable");}
    finally{db.release();}
  }});
}
