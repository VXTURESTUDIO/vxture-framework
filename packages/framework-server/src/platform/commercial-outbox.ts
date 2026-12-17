import { createHash, randomUUID } from "node:crypto";
import type { ConfigurationPgPool } from "../operations/configuration-postgres.js";
import { PlatformProtocolError, snapshotProtocolJson, withinPlatformSignal } from "./transport.js";
import type { CommercialUsageInput, CommercialUsageReceipt, createCommercialClient } from "./commercial.js";

export interface CommercialOutboxFact {
  readonly partition: string;
  readonly scopeKey: string;
  readonly input: CommercialUsageInput;
}
export interface CommercialOutboxRow extends CommercialOutboxFact { readonly fingerprint: string }
export interface CommercialOutboxTransaction {
  /** Record in the SAME transaction as the product business fact. */
  record(fact: CommercialOutboxFact): Promise<void>;
}
export interface CommercialOutboxStore {
  pending(partition: string, limit: number): Promise<readonly CommercialOutboxRow[]>;
  claim(row: CommercialOutboxRow, owner: string, leaseMs: number): Promise<boolean>;
  confirm(row: CommercialOutboxRow, owner: string, receipt: CommercialUsageReceipt): Promise<boolean>;
  release(row: CommercialOutboxRow, owner: string): Promise<void>;
}
export interface CommercialDeliveryBinding {
  /** Host resolves this recorded opaque scope to its registered service transport; never another product. */
  client(fact: CommercialOutboxFact): Promise<ReturnType<typeof createCommercialClient>>;
  invalidate(fact: CommercialOutboxFact): Promise<void>;
}
const token=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=512&&!/[\u0000-\u0020\u007f]/.test(v);
const digest=(f:CommercialOutboxFact)=>createHash("sha256").update(JSON.stringify([f.partition,f.scopeKey,f.input.metric,f.input.amount,f.input.idempotencyKey])).digest("hex");
function fact(raw:CommercialOutboxFact):CommercialOutboxFact {
  if(!raw||!token(raw.partition)||!token(raw.scopeKey)||!raw.input||typeof raw.input.metric!=="string"||! /^[a-z][a-z0-9_.-]{0,63}$/.test(raw.input.metric)||typeof raw.input.amount!=="string"||! /^[1-9][0-9]{0,17}$/.test(raw.input.amount)||typeof raw.input.idempotencyKey!=="string"||! /^[\x21-\x7e]{1,128}$/.test(raw.input.idempotencyKey)||Object.keys(raw.input).some(k=>!["metric","amount","idempotencyKey"].includes(k)))throw new PlatformProtocolError("invalid_input","commercial.consume");
  return Object.freeze({partition:raw.partition,scopeKey:raw.scopeKey,input:Object.freeze({metric:raw.input.metric,amount:raw.input.amount,idempotencyKey:raw.input.idempotencyKey})});
}
/** Background report only: never queues reserve, gauge, capability execution or a new retry key. */
export function createCommercialOutboxWorker(store:CommercialOutboxStore,binding:CommercialDeliveryBinding){
  return Object.freeze({async flush(partition:string,limit=50,signal?:AbortSignal){
    if(!token(partition)||!Number.isSafeInteger(limit)||limit<1||limit>100)throw new PlatformProtocolError("invalid_input","commercial.consume");
    const reading=signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000);
    const rows=snapshotProtocolJson(await withinPlatformSignal(()=>store.pending(partition,limit),reading),1048576) as readonly CommercialOutboxRow[];if(!Array.isArray(rows)||rows.length>limit)throw new PlatformProtocolError("invalid_response","commercial.consume");
    let confirmed=0,deferred=0,gated=0;
    for(const row of rows){signal?.throwIfAborted();const item=fact(row);if(item.partition!==partition||row.fingerprint!==digest(item))throw new PlatformProtocolError("invalid_response","commercial.consume");
      const active=signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000);
      const wait=<T>(work:()=>Promise<T>)=>withinPlatformSignal(work,active);
      const owner=randomUUID();if(await wait(()=>store.claim(row,owner,30000))!==true){deferred++;continue;}
      try{
        const client=await wait(()=>binding.client(item)),receipt=await wait(()=>client.report(item.input,{signal:active}));
        if(receipt.accepted!==true||receipt.intent!=="report")throw new PlatformProtocolError("unknown_outcome","commercial.consume");
        // Invalidation precedes confirmation: no confirmed delivery with stale local quota cache.
        await wait(()=>binding.invalidate(item));
        if(await wait(()=>store.confirm(row,owner,receipt))===true){confirmed++;if(receipt.gated)gated++;}else deferred++;
      }catch{deferred++;}
      finally{await withinPlatformSignal(()=>store.release(row,owner),AbortSignal.timeout(5000)).catch(()=>{});}
    }
    return Object.freeze({scanned:rows.length,confirmed,deferred,gated});
  }});
}
const schemaName=(v:string)=>{if(!/^[a-z][a-z0-9_]{0,62}$/.test(v))throw new PlatformProtocolError("invalid_input","commercial.consume");return '"'+v+'"';};
export function commercialOutboxSchemaSql(schema:string){const s=schemaName(schema);return `CREATE SCHEMA IF NOT EXISTS ${s};
CREATE TABLE IF NOT EXISTS ${s}.commercial_usage_outbox (
 partition text NOT NULL, scope_key text NOT NULL, idempotency_key text NOT NULL,
 metric text NOT NULL, amount text NOT NULL, fingerprint text NOT NULL,
 receipt jsonb, created_at timestamptz NOT NULL DEFAULT now(), confirmed_at timestamptz,
 lease_owner uuid, lease_until timestamptz,
 PRIMARY KEY(partition,scope_key,idempotency_key)
);
CREATE INDEX IF NOT EXISTS commercial_usage_pending ON ${s}.commercial_usage_outbox(partition,created_at) WHERE confirmed_at IS NULL;`;}
export interface CommercialSqlTransaction {query(sql:string,parameters?:readonly unknown[]):Promise<{readonly rows:readonly Record<string,unknown>[];readonly rowCount:number|null}>}
/** Use with the product's already-open business transaction; this function never commits. */
export function commercialOutboxTransaction(db:CommercialSqlTransaction,schema:string):CommercialOutboxTransaction{
  const s=schemaName(schema);
  return Object.freeze({async record(raw:CommercialOutboxFact){const f=fact(raw),hash=digest(f);
    await db.query(`INSERT INTO ${s}.commercial_usage_outbox(partition,scope_key,idempotency_key,metric,amount,fingerprint) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,[f.partition,f.scopeKey,f.input.idempotencyKey,f.input.metric,f.input.amount,hash]);
    const row=(await db.query(`SELECT fingerprint FROM ${s}.commercial_usage_outbox WHERE partition=$1 AND scope_key=$2 AND idempotency_key=$3`,[f.partition,f.scopeKey,f.input.idempotencyKey])).rows[0];
    if(row?.fingerprint!==hash)throw new PlatformProtocolError("conflict","commercial.consume");
  }});
}
export function createPostgresCommercialOutbox(pool:ConfigurationPgPool,schema:string):CommercialOutboxStore{
  const s=schemaName(schema);
  const using=async<T>(work:(db:CommercialSqlTransaction)=>Promise<T>)=>{const db=await pool.connect();try{return await work(db);}finally{db.release();}};
  const keys=(r:CommercialOutboxRow)=>[r.partition,r.scopeKey,r.input.idempotencyKey,r.fingerprint];
  return Object.freeze<CommercialOutboxStore>({
    pending:(partition,limit)=>using(async db=>{const rows=(await db.query(`SELECT partition,scope_key,idempotency_key,metric,amount,fingerprint FROM ${s}.commercial_usage_outbox WHERE partition=$1 AND confirmed_at IS NULL AND (lease_until IS NULL OR lease_until<now()) ORDER BY created_at,scope_key,idempotency_key LIMIT $2`,[partition,limit])).rows;
      return Object.freeze(rows.map(r=>{const f=fact({partition:String(r.partition),scopeKey:String(r.scope_key),input:{metric:String(r.metric),amount:String(r.amount),idempotencyKey:String(r.idempotency_key)}});if(r.fingerprint!==digest(f))throw new PlatformProtocolError("invalid_response","commercial.consume");return Object.freeze({...f,fingerprint:r.fingerprint});}));}),
    claim:(row,owner,leaseMs)=>using(async db=>{if(!Number.isSafeInteger(leaseMs)||leaseMs<1000||leaseMs>120000)throw new PlatformProtocolError("invalid_input","commercial.consume");const result=await db.query(`UPDATE ${s}.commercial_usage_outbox SET lease_owner=$5,lease_until=now()+($6::double precision * interval '1 millisecond') WHERE partition=$1 AND scope_key=$2 AND idempotency_key=$3 AND fingerprint=$4 AND confirmed_at IS NULL AND (lease_until IS NULL OR lease_until<now())`,[...keys(row),owner,leaseMs]);return result.rowCount===1;}),
    confirm:(row,owner,receipt)=>using(async db=>{const result=await db.query(`UPDATE ${s}.commercial_usage_outbox SET receipt=$6::jsonb,confirmed_at=now(),lease_owner=NULL,lease_until=NULL WHERE partition=$1 AND scope_key=$2 AND idempotency_key=$3 AND fingerprint=$4 AND lease_owner=$5 AND lease_until>=now() AND confirmed_at IS NULL`,[...keys(row),owner,JSON.stringify(receipt)]);return result.rowCount===1;}),
    release:(row,owner)=>using(async db=>{await db.query(`UPDATE ${s}.commercial_usage_outbox SET lease_owner=NULL,lease_until=NULL WHERE partition=$1 AND scope_key=$2 AND idempotency_key=$3 AND fingerprint=$4 AND lease_owner=$5`,[...keys(row),owner]);}),
  });
}
