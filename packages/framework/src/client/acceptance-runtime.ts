import { createOperationsDiagnosticsClient, DiagnosticsClientError } from "./diagnostics.js";
import { createDiagnosticRecoveryJournal, type DiagnosticRecoveryRecord } from "./diagnostic-recovery.js";
import type { CapabilityVerificationContext, CapabilityVerificationInput } from "../contracts/diagnostics.js";

export interface AcceptanceBrowserRuntimeOptions {
 readonly reportPath:string;readonly verificationPath:string;
 readonly csrf:()=>Promise<string>;readonly transport?:typeof fetch;
 /** Prefer sessionStorage. Host's opaque user/session partition, never a raw token, isolates records. */
 readonly storage:Pick<Storage,"getItem"|"setItem"|"removeItem"|"key"|"length">;
 readonly namespace?:string;
}
/** Full page-adapter composition. Client context only; no authority, platform URL or registration.
 * Enter after verified host session changes, clear on logout, dispose on app teardown.
 * Records survive refresh within one opaque principal partition; another user cannot list them.
 */
export function createAcceptanceBrowserRuntime(options:AcceptanceBrowserRuntimeOptions){
 const namespace=options.namespace??"framework:acceptance";
 if(!/^[A-Za-z0-9:_-]{1,48}$/.test(namespace))throw new DiagnosticsClientError("invalid_input");
 let client:ReturnType<typeof createOperationsDiagnosticsClient>|null=null,principal:string|null=null,disposed=false,epoch=0;
 let enteredScope:{scopeKey:string;generation:number}|null=null;
 const requireClient=()=>{if(disposed||!client)throw new DiagnosticsClientError("stale");return client;};
 async function withClient<T>(work:(value:ReturnType<typeof createOperationsDiagnosticsClient>)=>Promise<T>):Promise<T>{
  const current=requireClient(),before=epoch;
  try{const value=await work(current);if(disposed||before!==epoch||current!==client)throw new DiagnosticsClientError("stale");return value;}
  catch(error){if(disposed||before!==epoch||current!==client)throw new DiagnosticsClientError("stale");throw error;}
 }
 const buildAdapter=()=>{
 const boundEpoch=epoch,boundClient=requireClient();
 const selected=()=>{if(boundEpoch!==epoch||boundClient!==requireClient())throw new DiagnosticsClientError("stale");return boundClient;};
 const call=<T>(work:(value:ReturnType<typeof createOperationsDiagnosticsClient>)=>Promise<T>)=>{selected();return withClient(work);};
 const verification=Object.freeze({
  prepare:(id:string,signal:AbortSignal)=>call(value=>value.verification.prepare(id,signal)),
  describe:(id:string,target:string,signal:AbortSignal)=>call(value=>value.verification.describe(id,target,signal)),
  run:(id:string,input:CapabilityVerificationInput,context:CapabilityVerificationContext,requestId:string,confirmed:boolean,signal:AbortSignal)=>call(value=>value.verification.run(id,input,context,requestId,confirmed,signal)),
  recover:(id:string,requestId:string,signal:AbortSignal)=>call(value=>value.verification.recover(id,requestId,signal)),
  reconcile:(id:string,requestId:string,signal:AbortSignal)=>call(value=>value.verification.reconcile(id,requestId,signal)),
  pendingRecovery:():readonly DiagnosticRecoveryRecord[]=>selected().verification.pendingRecovery(),
  acknowledgeRecovery:(id:string,requestId:string)=>selected().verification.acknowledgeRecovery(id,requestId),
 });
 return Object.freeze({verification,
  read:(signal:AbortSignal)=>call(value=>value.read(signal)),
  run:(id:string,requestId:string,confirmed:boolean,signal:AbortSignal)=>call(value=>value.run(id,requestId,confirmed,signal)),
  recover:(id:string,requestId:string,signal:AbortSignal)=>call(value=>value.recover(id,requestId,signal)),
  pendingRecovery:():readonly DiagnosticRecoveryRecord[]=>selected().pendingRecovery().filter(record=>record.channel==="report"),
  acknowledgeRecovery:(id:string,requestId:string)=>selected().acknowledgeRecovery(id,requestId),
 });
 };
 let activeAdapter:ReturnType<typeof buildAdapter>|null=null;
 return Object.freeze({get adapter(){return activeAdapter??(activeAdapter=buildAdapter());},
  /** A 32-64 character opaque partition from the host; no username, email, product ID or bearer. */
  enter(principalPartition:string,scope?:{readonly scopeKey:string;readonly generation:number}){
   if(disposed||typeof principalPartition!=="string"||!/^[A-Za-z0-9_-]{32,64}$/.test(principalPartition))throw new DiagnosticsClientError("invalid_input");
   if(scope&&(!scope.scopeKey||scope.scopeKey.length>512||!Number.isSafeInteger(scope.generation)||scope.generation<1))throw new DiagnosticsClientError("invalid_input");
   if(principal!==principalPartition||!client){
    epoch++;activeAdapter=null;enteredScope=null;client?.clear();
    client=createOperationsDiagnosticsClient({reportPath:options.reportPath,verificationPath:options.verificationPath,csrf:options.csrf,
     ...(options.transport?{transport:options.transport}:{}),journal:createDiagnosticRecoveryJournal(options.storage,namespace+":"+principalPartition)});
    principal=principalPartition;
   }
   if(scope&&(!enteredScope||enteredScope.scopeKey!==scope.scopeKey||enteredScope.generation!==scope.generation)){epoch++;activeAdapter=null;client.enter(scope.scopeKey,scope.generation);enteredScope={scopeKey:scope.scopeKey,generation:scope.generation};}
  },
  /** Only diagnostic metadata is removed, never product drafts, cookies or another user partition. */
  clear(forgetCurrentRecords=false){
   epoch++;activeAdapter=null;enteredScope=null;client?.clear();const oldPrincipal=principal;principal=null;client=null;
   if(forgetCurrentRecords&&oldPrincipal){
    const prefix=namespace+":"+oldPrincipal+":";const keys:string[]=[];
    if(options.storage.length>10000)throw new DiagnosticsClientError("unavailable");
    for(let index=0;index<options.storage.length;index++){const key=options.storage.key(index);if(key?.startsWith(prefix))keys.push(key);}
    for(const key of keys){options.storage.removeItem(key);if(options.storage.getItem(key)!==null)throw new DiagnosticsClientError("unavailable");}
   }
   principal=null;client=null;
  },
  dispose(){epoch++;activeAdapter=null;enteredScope=null;disposed=true;client?.clear();client=null;principal=null;},
 });
}
