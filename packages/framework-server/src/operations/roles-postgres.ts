import { createHash } from "node:crypto";
import type { ConfigurationPgPool } from "./configuration-postgres.js";
import { parseProductRoleState as parseEmployeeRoles, parseWorkspaceRoleState, ProductRoleError, type ProductRoleStore, type ProductRoleTransaction } from "./roles.js";

const identifier=(v:string)=>{if(!/^[a-z][a-z0-9_]{0,62}$/.test(v))throw new ProductRoleError("invalid_input");return '"'+v+'"';};
/** Reviewed host migration only. Also requires auditSchemaSql(schema), in this same database. */
export function productRoleSchemaSql(schema:string):string {
  const s=identifier(schema);
  return `CREATE SCHEMA IF NOT EXISTS ${s};
CREATE TABLE IF NOT EXISTS ${s}.product_role_state (
 partition text PRIMARY KEY, revision bigint NOT NULL CHECK(revision>=1),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object')
);
CREATE TABLE IF NOT EXISTS ${s}.product_role_receipt (
 partition text NOT NULL, subject text NOT NULL, request_id text NOT NULL,
 request_hash text NOT NULL, revision bigint NOT NULL CHECK(revision>=1),
 PRIMARY KEY(partition,subject,request_id)
);`;
}
/** Global partition revision serializes role definitions and assignments, including first write.
 * No startup DDL, platform credential, product registration ID or employee profile is stored.
 */
function createPostgresRoleStore(pool:ConfigurationPgPool,schema:string,plane:"customer"|"workforce"):ProductRoleStore {
  const parseProductRoleState=plane==="workforce"?parseEmployeeRoles:parseWorkspaceRoleState;
  const s=identifier(schema);
  return Object.freeze({async transaction<T>(partition:string,work:(tx:ProductRoleTransaction)=>Promise<T>):Promise<T>{
    if(typeof partition!=="string"||!partition.length||partition.length>512||/[\u0000-\u0020]/.test(partition))throw new ProductRoleError("invalid_input");
    const db=await pool.connect();let committing=false,written=false;
    try{
      await db.query("BEGIN");
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,20261211))",[JSON.stringify([schema,partition,"product-roles"])]);
      const tx:ProductRoleTransaction={
        async current(){
          const r=(await db.query(`SELECT revision,payload FROM ${s}.product_role_state WHERE partition=$1`,[partition])).rows[0];
          if(!r)return parseProductRoleState({revision:0,roles:[],assignments:{}});
          try{const state=parseProductRoleState(r.payload);if(String(state.revision)!==String(r.revision))throw new ProductRoleError("unavailable");return state;}catch{throw new ProductRoleError("unavailable");}
        },
        async receipt(subject,requestId){
          const r=(await db.query(`SELECT request_hash,revision FROM ${s}.product_role_receipt WHERE partition=$1 AND subject=$2 AND request_id=$3`,[partition,subject,requestId])).rows[0];if(!r)return null;
          if(typeof r.request_hash!=="string"||! /^[a-f0-9]{64}$/.test(r.request_hash)||! /^(0|[1-9][0-9]*)$/.test(String(r.revision))||!Number.isSafeInteger(Number(r.revision))||Number(r.revision)<1)throw new ProductRoleError("unavailable");
          return Object.freeze({hash:r.request_hash,revision:Number(r.revision)});
        },
        async commit(raw,command,authority,hash){
          const state=parseProductRoleState(raw);
          if(written||authority.context.plane!==plane||authority.context.partition!==partition||state.revision!==command.expectedRevision+1||authority.localRevision!==command.expectedRevision||! /^[a-f0-9]{64}$/.test(hash))throw new ProductRoleError("conflict");
          written=true;
          if(command.expectedRevision===0){const r=await db.query(`INSERT INTO ${s}.product_role_state(partition,revision,payload) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING`,[partition,state.revision,JSON.stringify(state)]);if(r.rowCount!==1)throw new ProductRoleError("conflict");}
          else{const r=await db.query(`UPDATE ${s}.product_role_state SET revision=$2,payload=$3::jsonb WHERE partition=$1 AND revision=$4`,[partition,state.revision,JSON.stringify(state),command.expectedRevision]);if(r.rowCount!==1)throw new ProductRoleError("conflict");}
          await db.query(`INSERT INTO ${s}.product_role_receipt(partition,subject,request_id,request_hash,revision) VALUES($1,$2,$3,$4,$5)`,[partition,authority.subject,command.requestId,hash,state.revision]);
          const id="roles:"+createHash("sha256").update(JSON.stringify([partition,state.revision])).digest("hex");
          // Explicit safe event. Role payload, reason text, authority token/stamp are not exposed.
          const event={id,occurredAt:new Date().toISOString(),subject:authority.subject,action:"product_roles."+command.change.kind,resourceType:"product_roles",resourceKey:"directory",result:"succeeded",correlationId:command.requestId,revision:String(state.revision)};
          const fingerprint=createHash("sha256").update(JSON.stringify(event)).digest("hex");
          await db.query(`INSERT INTO ${s}.product_audit(partition,plane,id,occurred_at,subject,action,resource_type,resource_key,result,correlation_id,revision,fingerprint) VALUES($1,$12,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,[partition,event.id,event.occurredAt,event.subject,event.action,event.resourceType,event.resourceKey,event.result,event.correlationId,event.revision,fingerprint,plane]);
        },
      };
      const result=await work(tx);committing=true;await db.query("COMMIT");return result;
    }catch(error){if(!committing)await db.query("ROLLBACK").catch(()=>{});if(error instanceof ProductRoleError)throw error;throw new ProductRoleError(committing?"unknown_outcome":"unavailable");}
    finally{db.release();}
  }});
}

export function createPostgresProductRoleStore(pool:ConfigurationPgPool,schema:string):ProductRoleStore{return createPostgresRoleStore(pool,schema,"workforce");}
/** Host partition MUST include the verified workspace; never use the product-wide partition here. */
export function createPostgresWorkspaceRoleStore(pool:ConfigurationPgPool,schema:string):ProductRoleStore{return createPostgresRoleStore(pool,schema,"customer");}
