import { createHash } from "node:crypto";
import type { PlatformContext } from "../platform/transport.js";
import type { ConfigurationPgConnection, ConfigurationPgPool } from "./configuration-postgres.js";
import { AuditError, type ProductAuditEvent, type ProductAuditQuery, type ProductAuditStore } from "./audit.js";
const schemaName=(v:string)=>{if(!/^[a-z][a-z0-9_]{0,62}$/.test(v))throw new AuditError("invalid_input");return '"'+v+'"';};
const fingerprint=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
function row(r:Record<string,unknown>):ProductAuditEvent{
  const time=r.occurred_at instanceof Date?r.occurred_at.toISOString():r.occurred_at;
  if(typeof r.id!=="string"||typeof time!=="string"||!Number.isFinite(Date.parse(time))||typeof r.subject!=="string"||typeof r.action!=="string"||!(r.resource_type===null||typeof r.resource_type==="string")||!(r.resource_key===null||typeof r.resource_key==="string")||typeof r.correlation_id!=="string"||!["allowed","denied","succeeded","failed","unknown"].includes(String(r.result))||!(r.revision===null||typeof r.revision==="string"))throw new AuditError("unavailable");
  return {id:r.id,occurredAt:time,subject:r.subject,action:r.action,resourceType:r.resource_type,resourceKey:r.resource_key,result:r.result as ProductAuditEvent["result"],correlationId:r.correlation_id,revision:r.revision};
}
export function auditSchemaSql(schema:string){const s=schemaName(schema);return `CREATE SCHEMA IF NOT EXISTS ${s};
CREATE TABLE IF NOT EXISTS ${s}.product_audit (
 partition text NOT NULL, plane text NOT NULL CHECK(plane IN ('customer','workforce')), id text NOT NULL,
 occurred_at timestamptz NOT NULL, subject text NOT NULL, action text NOT NULL,
 resource_type text, resource_key text, result text NOT NULL CHECK(result IN ('allowed','denied','succeeded','failed','unknown')),
 correlation_id text NOT NULL, revision text, fingerprint text NOT NULL, PRIMARY KEY(partition,plane,id)
);
CREATE INDEX IF NOT EXISTS product_audit_seek ON ${s}.product_audit(partition,plane,occurred_at DESC,id DESC);`;}
async function appendEvent(db:ConfigurationPgConnection,s:string,partition:string,plane:string,event:ProductAuditEvent):Promise<void>{
  const hash=fingerprint(event);
  await db.query(`INSERT INTO ${s}.product_audit(partition,plane,id,occurred_at,subject,action,resource_type,resource_key,result,correlation_id,revision,fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING`,[partition,plane,event.id,event.occurredAt,event.subject,event.action,event.resourceType,event.resourceKey,event.result,event.correlationId,event.revision,hash]);
  const existing=(await db.query(`SELECT fingerprint FROM ${s}.product_audit WHERE partition=$1 AND plane=$2 AND id=$3`,[partition,plane,event.id])).rows[0];
  if(existing?.fingerprint!==hash)throw new AuditError("invalid_input");
}
/** Internal workforce worker. Requires both reviewed schemas in the SAME PostgreSQL database.
 * Insert and removal commit together; lost COMMIT responses are safe to resume by draining again.
 * Never expose a caller-selected partition over HTTP or delete entries on append failure.
 */
export function createConfigurationAuditDrain(pool:ConfigurationPgPool,schema:string){
  const s=schemaName(schema);
  return Object.freeze({async drain(partition:string,limit=100):Promise<{readonly transferred:number}>{
    if(typeof partition!=="string"||!partition.length||partition.length>512||/[\u0000-\u001f]/.test(partition)||!Number.isSafeInteger(limit)||limit<1||limit>500)throw new AuditError("invalid_input");
    const db=await pool.connect();
    try{
      await db.query("BEGIN");
      const pending=await db.query(`SELECT level,scope,revision,subject,request_id,created_at,plane FROM ${s}.config_audit_outbox WHERE partition=$1 ORDER BY created_at,level,scope,revision LIMIT $2 FOR UPDATE SKIP LOCKED`,[partition,limit]);
      for(const r of pending.rows){
        const revision=String(r.revision),time=r.created_at instanceof Date?r.created_at.toISOString():r.created_at;
        if(typeof r.level!=="string"||!r.level.length||typeof r.scope!=="string"||!r.scope.length||typeof r.subject!=="string"||!r.subject.length||typeof r.request_id!=="string"||!r.request_id.length||typeof time!=="string"||!Number.isFinite(Date.parse(time))||! /^[1-9][0-9]{0,15}$/.test(revision)||!Number.isSafeInteger(Number(revision)))throw new AuditError("unavailable");
        const id="config:"+fingerprint([partition,r.level,r.scope,revision]);
        const event:ProductAuditEvent={id,occurredAt:new Date(time).toISOString(),subject:r.subject,action:"configuration.changed",resourceType:"configuration:"+r.level,resourceKey:r.scope,result:"succeeded",correlationId:r.request_id,revision};
        if(r.plane!=="customer"&&r.plane!=="workforce")throw new AuditError("unavailable");
        await appendEvent(db,s,partition,r.plane,event);
        const removed=await db.query(`DELETE FROM ${s}.config_audit_outbox WHERE partition=$1 AND level=$2 AND scope=$3 AND revision=$4`,[partition,r.level,r.scope,revision]);
        if(removed.rowCount!==1)throw new AuditError("unavailable");
      }
      await db.query("COMMIT");
      return Object.freeze({transferred:pending.rows.length});
    }catch(error){await db.query("ROLLBACK").catch(()=>{});if(error instanceof AuditError)throw error;throw new AuditError("unavailable");}
    finally{db.release();}
  }});
}
/** Audits are immutable; an ID reused with another event is a conflict, never an overwrite. */
export function createPostgresAuditStore(pool:ConfigurationPgPool,schema:string):ProductAuditStore & {append(context:PlatformContext,event:ProductAuditEvent):Promise<void>}{
  const s=schemaName(schema);
  return Object.freeze<ProductAuditStore & {append(context:PlatformContext,event:ProductAuditEvent):Promise<void>}>({
    async append(context,event){
      if(!context.partition||!["customer","workforce"].includes(context.plane)||!event.id||!event.subject||!event.action||!Number.isFinite(Date.parse(event.occurredAt)))throw new AuditError("invalid_input");
      // Select explicit fields: no metadata, tokens, request bodies or upstream errors are persisted.
      const safe:ProductAuditEvent={id:event.id,occurredAt:new Date(event.occurredAt).toISOString(),subject:event.subject,action:event.action,resourceType:event.resourceType,resourceKey:event.resourceKey,result:event.result,correlationId:event.correlationId,revision:event.revision};
      const partition=context.partition,plane=context.plane,db=await pool.connect();
      try{await appendEvent(db,s,partition,plane,safe);}finally{db.release();}
    },
    async page(context,resources,query){
      const bind=fingerprint([context.partition,context.plane,resources===null?null:[...resources].sort(),query.from,query.until,query.action??null,query.resourceType??null]);
      let afterTime:string|null=null,afterId:string|null=null;
      if(query.cursor){try{if(!/^[A-Za-z0-9_-]{1,2048}$/.test(query.cursor))throw Error();const parsed=JSON.parse(Buffer.from(query.cursor,"base64url").toString("utf8")) as Record<string,unknown>;
        if(parsed.binding!==bind||typeof parsed.time!=="string"||!Number.isFinite(Date.parse(parsed.time))||typeof parsed.id!=="string"||!parsed.id.length||parsed.id.length>512||Object.keys(parsed).length!==3)throw Error();afterTime=parsed.time;afterId=parsed.id;
      }catch{throw new AuditError("invalid_input");}}
      const limit=query.limit??50;if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw new AuditError("invalid_input");
      const db=await pool.connect();try{
        const result=await db.query(`SELECT id,to_char(occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS occurred_at,subject,action,resource_type,resource_key,result,correlation_id,revision FROM ${s}.product_audit WHERE partition=$1 AND plane=$2 AND occurred_at >= $3 AND occurred_at < $4 AND ($5::text IS NULL OR action=$5) AND ($6::text IS NULL OR resource_type=$6) AND ($7::text[] IS NULL OR resource_key=ANY($7::text[])) AND ($8::timestamptz IS NULL OR (occurred_at,id)<($8::timestamptz,$9::text)) ORDER BY occurred_at DESC,id DESC LIMIT $10`,[context.partition,context.plane,query.from,query.until,query.action??null,query.resourceType??null,resources,afterTime,afterId,limit+1]);
        const items=result.rows.slice(0,limit).map(row),last=items.at(-1);
        const nextCursor=result.rows.length>limit&&last?Buffer.from(JSON.stringify({binding:bind,time:last.occurredAt,id:last.id})).toString("base64url"):null;
        return Object.freeze({items:Object.freeze(items),nextCursor});
      }finally{db.release();}
    },
  });
}
