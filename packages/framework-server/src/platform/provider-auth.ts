import { jwtVerify, type JWTVerifyGetKey } from "jose";
import { withinPlatformSignal } from "./transport.js";
export interface ProviderAuthBinding {
  /** Trusted resolver controls the public issuer and pinned network JWKS separately. */
  verification():Promise<{readonly issuer:string;readonly audience:string;readonly requiredScope:string;readonly keys:JWTVerifyGetKey;readonly operationsEnabled:boolean;readonly revision?:string}>;
  /** Live policy checks registration/revocation without exposing credentials. */
  current(caller:string,jti:string):Promise<boolean>;
}
export type ProviderCaller={readonly caller:string;readonly mode:"obo"|"service";readonly subject:string|null;readonly tenantId:string|null;readonly workspaceId:string|null;readonly expiresAt:number;readonly jti:string;readonly verificationRevision?:string;readonly operations:null|{readonly executionId:string;readonly costSubjectId:string;readonly authorizationRef:string;readonly environment:"stable"|"beta";readonly taskId:string;readonly callId:string}};
export class ProviderAuthenticationError extends Error{constructor(){super("Provider authentication rejected");}}
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const attribution=(v:unknown):v is string=>typeof v==="string"&&/^[\x21-\x7e]{1,128}$/.test(v);
/** Stateless verification: no raw bearer is returned, cached or copied into framework state. */
export async function verifyProviderRequest(request:Request,binding:ProviderAuthBinding):Promise<ProviderCaller>{
  try{
    const signal=AbortSignal.any([request.signal,AbortSignal.timeout(15000)]),wait=<T>(work:()=>Promise<T>)=>withinPlatformSignal(work,signal);
    const header=request.headers.get("authorization");if(!header||header.length>32768||!/^Bearer [A-Za-z0-9_.-]+$/.test(header))throw Error();
    const configuration=async()=>{const raw=await wait(()=>binding.verification());
      if(typeof raw.issuer!=="string"||raw.issuer.length>2048||typeof raw.audience!=="string"||typeof raw.requiredScope!=="string"||typeof raw.keys!=="function"||typeof raw.operationsEnabled!=="boolean"||raw.revision!==undefined&&(typeof raw.revision!=="string"||!raw.revision.length||raw.revision.length>512||/[\u0000-\u001f]/.test(raw.revision)))throw Error();
      return Object.freeze({issuer:raw.issuer,audience:raw.audience,requiredScope:raw.requiredScope,keys:raw.keys,operationsEnabled:raw.operationsEnabled,revision:raw.revision});
    };
    const v=await configuration();
    const issuer=new URL(v.issuer);
    if(issuer.username||issuer.password||issuer.hash||issuer.search||issuer.protocol!=="https:"&&!(issuer.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(issuer.hostname))||! /^[a-z][a-z0-9_-]{0,63}$/.test(v.audience)||! /^tool:[a-z][a-z0-9_-]{0,63}$/.test(v.requiredScope))throw Error();
    const {payload:p}=await wait(()=>jwtVerify(header.slice(7),v.keys,{issuer:v.issuer,audience:v.audience,algorithms:["RS256"],requiredClaims:["exp","iat","jti"],clockTolerance:30}));

    if(p.aud!==v.audience||p.scope!==v.requiredScope||v.requiredScope!=="tool:"+v.audience||!Number.isSafeInteger(p.exp)||!Number.isSafeInteger(p.iat)||Number(p.exp)<=Date.now()/1000||Number(p.exp)<=Number(p.iat)||Number(p.iat)>Date.now()/1000+30||Number(p.exp)-Number(p.iat)>300||!attribution(p.jti)||!p.act||typeof p.act!=="object"||Array.isArray(p.act))throw Error();
    const caller=(p.act as Record<string,unknown>).sub;if(typeof caller!=="string"||! /^[a-z][a-z0-9_-]{0,31}$/.test(caller)||p.mode!=="obo"&&p.mode!=="service")throw Error();
    let operations:ProviderCaller["operations"]=null;
    if(p.profile!==undefined||p.purpose!==undefined||p.cost_subject_id!==undefined){
      if(v.operationsEnabled!==true||p.mode!=="service"||p.profile!=="cost-subject-v1"||p.purpose!=="product_operations"||!uuid(p.execution_id)||!uuid(p.cost_subject_id)||!uuid(p.authz_ref)||!["stable","beta"].includes(String(p.environment))||!attribution(p.task_id)||!attribution(p.call_id)||["sub","realm","userType","tenant_id","org_id","workspace_id","active_org","active_workspace"].some(k=>p[k]!==undefined))throw Error();
      operations={executionId:p.execution_id,costSubjectId:p.cost_subject_id,authorizationRef:p.authz_ref,environment:p.environment as "stable"|"beta",taskId:p.task_id,callId:p.call_id};
    }else{
      if(p.mode==="obo"&&!attribution(p.sub)||p.mode==="service"&&p.sub!==undefined||p.tenant_id!==undefined&&p.tenant_id!==null&&!uuid(p.tenant_id)||p.org_id!==undefined&&p.org_id!==null&&!uuid(p.org_id)||!uuid(p.workspace_id)||typeof p.tenant_id==="string"&&typeof p.org_id==="string"&&p.tenant_id!==p.org_id)throw Error();
    }
    if(await wait(()=>binding.current(caller,p.jti!))!==true||Number(p.exp)<=Date.now()/1000)throw Error();
    const after=await configuration();
    if(v.issuer!==after.issuer||v.audience!==after.audience||v.requiredScope!==after.requiredScope||v.operationsEnabled!==after.operationsEnabled||v.revision!==after.revision)throw Error();
    signal.throwIfAborted();if(Number(p.exp)<=Date.now()/1000)throw Error();
    return Object.freeze({caller,mode:p.mode,subject:typeof p.sub==="string"?p.sub:null,tenantId:typeof p.tenant_id==="string"?p.tenant_id:typeof p.org_id==="string"?p.org_id:null,workspaceId:typeof p.workspace_id==="string"?p.workspace_id:null,expiresAt:Number(p.exp),jti:p.jti,...(v.revision!==undefined?{verificationRevision:v.revision}:{}),operations:operations?Object.freeze(operations):null});
  }catch{throw new ProviderAuthenticationError();}
}
