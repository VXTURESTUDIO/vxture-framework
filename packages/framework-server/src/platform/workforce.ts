import { validateHistoryQuery, parseHistoryPage, type HistoryKind, type HistoryQuery } from "@vxturestudio/app-framework/resources";
import { PlatformProtocolError, platformJson, protocolRecord, requirePlatformStatus, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformTransport } from "./transport.js";
export interface WorkforceBinding {
  /** Compares against the trusted registration without storing its ID in framework config. */
  matchesProduct(productId: string): Promise<boolean>;
  subject(): Promise<string>;
  environment(): Promise<"stable" | "beta">;
}
export interface WorkforceAccess { readonly subject: string; readonly authorized: boolean; readonly role: "owner" | "member" | null; readonly revision: string; readonly ownerMissing: boolean }
export interface WorkforceDirectoryMember { readonly subject: string; readonly displayName: string | null; readonly role: "owner" | "member"; readonly effective: boolean }
const operator=(v:unknown):v is string=>typeof v==="string"&&/^opr_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const revision=(v:unknown):v is string=>typeof v==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(v)&&BigInt(v)<=9223372036854775807n;
const cursor=(v:unknown):v is string|null=>v===null||typeof v==="string"&&v.length>0&&v.length<=512&&!/[\u0000-\u0020]/.test(v);
/** Read-only platform qualification. Local product roles remain a separate intersection. */
export function createWorkforceDirectory(transport:PlatformTransport,binding:WorkforceBinding){
  async function post(operation:"workforce.access"|"workforce.members"|"workforce.events"|"workforce.context"|"workforce.usage"|"workforce.costs",body:Readonly<Record<string,unknown>>={},signal?:AbortSignal){
    const lease=await transport.request(operation,{body,...(signal?{signal}:{})});requirePlatformStatus(lease,operation);
    try{
      const r=protocolRecord(await platformJson(lease,operation));
      const echoed=r.product_id;
      if((operation==="workforce.access"||operation==="workforce.members"||operation==="workforce.context")&&typeof echoed!=="string")throw Error();
      if(echoed!==undefined&&(typeof echoed!=="string"||!await withinPlatformSignal(()=>binding.matchesProduct(echoed),lease.signal)))throw Error();
      await lease.assertCurrent();return r;
    }catch(error){if(error instanceof PlatformProtocolError)throw error;throw new PlatformProtocolError("invalid_response",operation);}
  }
  async function access(signal:AbortSignal=AbortSignal.timeout(15000)):Promise<WorkforceAccess>{
    const before=await withinPlatformSignal(()=>binding.subject(),signal);if(!operator(before))throw new PlatformProtocolError("unauthenticated","workforce.access");
    const r=await post("workforce.access",{},signal);
    if(r.subject!==before||before!==await withinPlatformSignal(()=>binding.subject(),signal)||typeof r.authorized!=="boolean"||typeof r.owner_missing!=="boolean"||!revision(r.revision)||r.authorized&&(r.owner_missing||!["owner","member"].includes(String(r.role)))||!r.authorized&&r.role!==null)throw new PlatformProtocolError("invalid_response","workforce.access");
    return Object.freeze({subject:before,authorized:r.authorized,role:r.role as WorkforceAccess["role"],revision:r.revision,ownerMissing:r.owner_missing});
  }
  return Object.freeze({access,
    async members(maxPages=100,signal:AbortSignal=AbortSignal.timeout(120000)){
      if(!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>1000)throw new PlatformProtocolError("invalid_input","workforce.members");
      const context=await withinPlatformSignal(()=>transport.current(),signal),before=await access(signal);
      if(!before.authorized||before.role!=="owner")throw new PlatformProtocolError("denied","workforce.members");
      const subjects=new Set<string>(),cursors=new Set<string>(),items:WorkforceDirectoryMember[]=[];let next:string|null=null,ownerCount:number|null=null;
      for(let page=0;page<maxPages;page++){
        signal.throwIfAborted();
        const r=await post("workforce.members",{limit:100,...(next?{cursor:next}:{})},signal);
        if(r.revision!==before.revision)throw new PlatformProtocolError("conflict","workforce.members");
        if(r.enabled!==true||r.owner_missing!==false||!Number.isSafeInteger(r.owner_count)||Number(r.owner_count)<1||r.recommended_owner_count!==2||!Array.isArray(r.items)||r.items.length>100||!cursor(r.nextCursor))throw new PlatformProtocolError("invalid_response","workforce.members");
        if(ownerCount!==null&&ownerCount!==r.owner_count)throw new PlatformProtocolError("conflict","workforce.members");ownerCount=Number(r.owner_count);
        for(const value of r.items){const m=protocolRecord(value);if(!operator(m.subject)||subjects.has(m.subject)||!["owner","member"].includes(String(m.role))||typeof m.effective!=="boolean"||!(m.display_name===null||typeof m.display_name==="string"&&m.display_name.length<=255))throw new PlatformProtocolError("invalid_response","workforce.members");subjects.add(m.subject);items.push(Object.freeze({subject:m.subject,displayName:m.display_name,role:m.role as WorkforceDirectoryMember["role"],effective:m.effective}));}
        next=r.nextCursor;
        if(next===null){
          const after=await access(signal);if(!after.authorized||after.role!=="owner"||after.subject!==before.subject||after.revision!==before.revision||!samePlatformContext(context,await transport.current()))throw new PlatformProtocolError("conflict","workforce.members");
          if(items.filter(m=>m.role==="owner"&&m.effective).length!==ownerCount||!items.some(m=>m.subject===before.subject&&m.role==="owner"&&m.effective))throw new PlatformProtocolError("invalid_response","workforce.members");
          // Only complete snapshots may reconcile local roles; never a partial page.
          return Object.freeze({complete:true as const,revision:before.revision,items:Object.freeze(items)});
        }
        if(cursors.has(next))throw new PlatformProtocolError("invalid_response","workforce.members");cursors.add(next);
      }
      throw new PlatformProtocolError("invalid_response","workforce.members");
    },
    async events(after:string,limit=100){
      if(!revision(after)||!Number.isSafeInteger(limit)||limit<1||limit>100)throw new PlatformProtocolError("invalid_input","workforce.events");
      const before=await transport.current(),r=await post("workforce.events",{after,limit});
      if(!Array.isArray(r.items)||r.items.length>limit||!(r.nextCursor===null||revision(r.nextCursor)))throw new PlatformProtocolError("invalid_response","workforce.events");
      let previous=BigInt(after);const ids=new Set<string>();
      const items=r.items.map(value=>{const e=protocolRecord(value);const occurred=e.occurred_at;
        if(typeof e.event_id!=="string"||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(e.event_id)||ids.has(e.event_id)||!revision(e.revision)||BigInt(e.revision)<=previous||typeof e.action!=="string"||! /^[a-z][a-z0-9_.-]{0,127}$/.test(e.action)||typeof occurred!=="string"||!Number.isFinite(Date.parse(occurred))||!(e.subject===null||operator(e.subject)))throw new PlatformProtocolError("invalid_response","workforce.events");
        ids.add(e.event_id);previous=BigInt(e.revision);return Object.freeze({id:e.event_id,revision:e.revision,action:e.action,occurredAt:occurred,subject:e.subject});
      });
      if(r.nextCursor!==null&&(!items.length||r.nextCursor!==items.at(-1)!.revision)||!samePlatformContext(before,await transport.current()))throw new PlatformProtocolError("invalid_response","workforce.events");
      return Object.freeze({items:Object.freeze(items),nextCursor:r.nextCursor});
    },
    context:()=>post("workforce.context"),
    async history(kind:HistoryKind,input:HistoryQuery){
      try{input=snapshotProtocolJson(input,16384) as unknown as HistoryQuery;}catch{throw new PlatformProtocolError("invalid_input",kind==="usage"?"workforce.usage":"workforce.costs");}
      let query:HistoryQuery;try{query=validateHistoryQuery(kind,input);}catch{throw new PlatformProtocolError("invalid_input","workforce.usage");}
      const before=await transport.current(),environment=await binding.environment(),operation=kind==="usage"?"workforce.usage":"workforce.costs";
      const r=await post(operation,{...query});
      if(!Array.isArray(r.items)||r.items.length>(query.limit??100)||!cursor(r.nextCursor)||query.cursor!==undefined&&r.nextCursor===query.cursor)throw new PlatformProtocolError("invalid_response",operation);
      const items=[];
      for(const value of r.items){const row=protocolRecord(value);
        if((kind==="usage"||row.product_id!==undefined)&&(typeof row.product_id!=="string"||!await binding.matchesProduct(row.product_id))||(kind==="usage"||row.environment!==undefined)&&row.environment!==environment)throw new PlatformProtocolError("invalid_response",operation);
        if(kind==="usage"){
          if(typeof row.occurred_at!=="string"||!Number.isFinite(Date.parse(row.occurred_at))||Date.parse(row.occurred_at)<Date.parse(query.from)||Date.parse(row.occurred_at)>=Date.parse(query.to)||query.task_id!==undefined&&row.task_id!==query.task_id||query.provider!==undefined&&row.reporter!==query.provider||!Array.isArray(row.measurements)||query.metric!==undefined&&!row.measurements.some(m=>protocolRecord(m).metric===query.metric))throw new PlatformProtocolError("invalid_response",operation);
          items.push({reservationId:row.reservation_id,executionId:row.execution_id,taskId:row.task_id,callId:row.call_id,occurredAt:row.occurred_at,quotaStatus:row.quota_status,costStatus:row.cost_status,measurements:row.measurements.map(value=>{const m=protocolRecord(value);return {metric:m.metric,unit:m.unit,amount:m.amount};})});
        }else{
          if(!Array.isArray(row.amounts))throw new PlatformProtocolError("invalid_response",operation);
          items.push({key:row.key,unit:row.unit,rawAmount:row.raw_amount,creditsMicro:row.credits_micro,snapshotAt:row.snapshot_at,amounts:row.amounts.map(value=>{const a=protocolRecord(value);return {currency:a.currency,estimated:a.estimated,confirmed:a.confirmed,pendingCount:a.pending_count};})});
        }
      }
      if(!samePlatformContext(before,await transport.current())||environment!==await binding.environment())throw new PlatformProtocolError("context_changed",operation);
      try{return parseHistoryPage({schemaVersion:1,plane:"workforce",scopeKey:before.scopeKey,kind,source:"accounts:operations-history",items,nextCursor:r.nextCursor},before.scopeKey,kind);}
      catch{throw new PlatformProtocolError("invalid_response",operation);}
    },
  });
}
