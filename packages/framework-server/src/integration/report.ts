import { OPERATIONS_DIAGNOSTIC_CHECKS, type DiagnosticObservation, type OperationsDiagnosticsSnapshot } from "@vxturestudio/app-framework/contracts";
import { parsePlatformContext, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformContext } from "../platform/transport.js";
import { ProbeError, type ProbeDefinition, type createProbeCoordinator } from "./probes.js";
export interface OperationsReportHost {
  authority():Promise<{readonly context:PlatformContext;readonly subject:string;readonly stamp:string;readonly allowed:boolean}>;
  configured(context:PlatformContext):Promise<readonly string[]>;
  runtime(context:PlatformContext):Promise<OperationsDiagnosticsSnapshot["runtime"]>;
}
const mapping:Readonly<Record<string,string>>={"c1.registration":"framework.configuration","c1.session":"framework.c1.identity","c1.exchange":"framework.c1.exchange","workforce.access":"framework.workforce.eligibility","workforce.members":"framework.workforce.members","provider.visibility":"framework.provider.visibility","c2.entitlements":"framework.c2.entitlements","c3.provisioning":"framework.c3.provisioning","atlas.catalog":"framework.atlas.catalog","runos.manifest":"framework.runos.manifest"};
/** Read a current report explicitly. No probes at page render, no writes/billable execution here.
 * Migrates vxtpl's readPlatformReport composition; real exercise stays in durable coordinator.
 */
export function createOperationsReportService(host:OperationsReportHost,definitions:readonly ProbeDefinition[],coordinator:ReturnType<typeof createProbeCoordinator>){
  const directory=new Map(definitions.map(d=>[d.id,Object.freeze({...d})]));
  if(directory.size!==definitions.length||definitions.some(d=>! /^[a-z][a-z0-9_.-]{0,127}$/.test(d.id)||!Number.isSafeInteger(d.timeoutMs)||d.timeoutMs<1||d.timeoutMs>300000))throw new ProbeError("invalid_input");
  const current=async()=>{const a=snapshotProtocolJson(await host.authority(),8192) as Awaited<ReturnType<OperationsReportHost["authority"]>>;if(a.allowed!==true||typeof a.subject!=="string"||!a.subject.length||a.subject.length>512||typeof a.stamp!=="string"||!a.stamp.length||a.stamp.length>512)throw new ProbeError("denied");return Object.freeze({...a,context:parsePlatformContext(a.context)});};
  const equal=(a:Awaited<ReturnType<typeof current>>,b:Awaited<ReturnType<typeof current>>)=>a.subject===b.subject&&a.stamp===b.stamp&&samePlatformContext(a.context,b.context);
  return Object.freeze({
    async read(signal?:AbortSignal,requestedIds?:readonly string[]):Promise<OperationsDiagnosticsSnapshot>{
      if(requestedIds!==undefined){try{requestedIds=snapshotProtocolJson(requestedIds,16384) as readonly string[];}catch{throw new ProbeError("invalid_input");}if(!Array.isArray(requestedIds))throw new ProbeError("invalid_input");}
      const selected=requestedIds===undefined?OPERATIONS_DIAGNOSTIC_CHECKS:OPERATIONS_DIAGNOSTIC_CHECKS.filter(c=>requestedIds.includes(c.id));
      if(requestedIds!==undefined&&(!Array.isArray(requestedIds)||!requestedIds.length||requestedIds.length>100||new Set(requestedIds).size!==requestedIds.length||selected.length!==requestedIds.length))throw new ProbeError("invalid_input");
      signal=signal?AbortSignal.any([signal,AbortSignal.timeout(60000)]):AbortSignal.timeout(60000);
      const active=signal;
      const a=await withinPlatformSignal(current,signal);if(a.context.plane!=="workforce")throw new ProbeError("denied");
      const configured=snapshotProtocolJson(await withinPlatformSignal(()=>host.configured(a.context),signal),16384) as readonly string[];
      if(!Array.isArray(configured)||configured.some(id=>!OPERATIONS_DIAGNOSTIC_CHECKS.some(c=>c.id===id)))throw new ProbeError("unavailable");
      // A report does not call customer C2/C3 under an employee token. Independent configured
      // acceptance bindings must supply definitions for those checks; unbound modules stay pending.
      const observations:DiagnosticObservation[]=[];
      for(const check of selected){
        active.throwIfAborted();
        if(!equal(a,await withinPlatformSignal(current,active)))throw new ProbeError("conflict");
        const definition=directory.get(mapping[check.id]??check.id);
        if(!definition){observations.push({id:check.id,state:"not_configured",observedAt:null,detail:"verification_planned"});continue;}
        if(!configured.includes(check.id)){observations.push({id:check.id,state:"not_configured",observedAt:null,detail:"module_not_configured"});continue;}
        if(check.effect!=="read"){
          if(definition){
            try{const receipt=await withinPlatformSignal(()=>coordinator.latest(definition.id),active);if(receipt){observations.push({id:check.id,state:receipt.state==="reserved"||receipt.state==="running"?"running":receipt.state==="succeeded"?"passed":receipt.state==="failed"?"failed":"unknown",observedAt:receipt.observedAt,detail:receipt.evidence?.code??"receipt_pending",receiptId:receipt.id,requestId:receipt.requestId});continue;}}
            catch{observations.push({id:check.id,state:"unknown",observedAt:null,detail:"receipt_history_unavailable"});continue;}
          }
          observations.push({id:check.id,state:"not_checked",observedAt:null,detail:"explicit_verification_required"});continue;
        }
        if(!definition||definition.effect!=="read"){observations.push({id:check.id,state:"not_checked",observedAt:null,detail:"explicit_verification_required"});continue;}
        try{
          if(!Number.isSafeInteger(definition.timeoutMs)||definition.timeoutMs<1||definition.timeoutMs>300000)throw new ProbeError("unavailable");
          const checkSignal=AbortSignal.any([active,AbortSignal.timeout(definition.timeoutMs)]);
          const evidence=await withinPlatformSignal(()=>definition.execute(a.context,{},checkSignal),checkSignal);
          if(!["succeeded","failed","unknown"].includes(evidence.outcome)||! /^[A-Za-z0-9_.:-]{1,128}$/.test(evidence.code))throw new ProbeError("unavailable");
          observations.push({id:check.id,state:evidence.outcome==="succeeded"?"passed":evidence.outcome==="failed"?"failed":"unknown",observedAt:new Date().toISOString(),detail:evidence.code,code:evidence.code});
        }catch{observations.push({id:check.id,state:"unknown",observedAt:new Date().toISOString(),detail:"observation_unavailable"});}
      }
      const runtime=snapshotProtocolJson(await withinPlatformSignal(()=>host.runtime(a.context),signal),16384) as OperationsDiagnosticsSnapshot["runtime"];
      if(!Number.isFinite(Date.parse(runtime.startedAt))||!Number.isFinite(runtime.uptimeSeconds)||runtime.uptimeSeconds<0||[runtime.pending,runtime.unknown,runtime.outbox].some(v=>v!==null&&(!Number.isSafeInteger(v)||v<0))||runtime.lastFailure!==null&&(typeof runtime.lastFailure!=="string"||! /^[A-Za-z0-9_.:-]{1,128}$/.test(runtime.lastFailure)))throw new ProbeError("unavailable");
      if(!equal(a,await withinPlatformSignal(current,signal)))throw new ProbeError("conflict");
      return Object.freeze({schemaVersion:1,scopeKey:a.context.scopeKey,generation:a.context.generation,observedAt:new Date().toISOString(),observations:Object.freeze(observations),runtime:Object.freeze({...runtime})});
    },
    async findRequest(id:string,requestId:string,signal?:AbortSignal):Promise<DiagnosticObservation|null>{
      const active=signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000);
      if(! /^[A-Za-z0-9_-]{8,128}$/.test(requestId))throw new ProbeError("invalid_input");
      const check=OPERATIONS_DIAGNOSTIC_CHECKS.find(c=>c.id===id);if(!check)throw new ProbeError("invalid_input");
      const a=await withinPlatformSignal(current,active);if(a.context.plane!=="workforce")throw new ProbeError("denied");
      const definition=directory.get(mapping[id]??id);if(!definition)throw new ProbeError("unavailable");
      const receipt=await withinPlatformSignal(()=>coordinator.findRequest(definition.id,requestId),active);
      if(!equal(a,await withinPlatformSignal(current,active)))throw new ProbeError("conflict");
      if(!receipt)return null;
      return Object.freeze({id,state:receipt.state==="reserved"||receipt.state==="running"?"running":receipt.state==="succeeded"?"passed":receipt.state==="failed"?"failed":"unknown",observedAt:receipt.observedAt,detail:receipt.evidence?.code??"receipt_pending",receiptId:receipt.id,requestId:receipt.requestId,...(receipt.evidence?{code:receipt.evidence.code}:{})});
    },
    async run(id:string,requestId:string,confirmed:boolean,signal?:AbortSignal):Promise<DiagnosticObservation>{
      signal=signal?AbortSignal.any([signal,AbortSignal.timeout(120000)]):AbortSignal.timeout(120000);
      const active=signal;
      const check=OPERATIONS_DIAGNOSTIC_CHECKS.find(c=>c.id===id);if(!check||check.effect!=="read")throw new ProbeError("invalid_input");
      const a=await withinPlatformSignal(current,active);if(a.context.plane!=="workforce")throw new ProbeError("denied");
      const configured=await withinPlatformSignal(()=>host.configured(a.context),active);if(!Array.isArray(configured)||!configured.includes(id))throw new ProbeError("denied");
      const definition=directory.get(mapping[id]??id);if(!definition)throw new ProbeError("unavailable");
      if(check.effect!==definition.effect)throw new ProbeError("denied");
      const receipt=await coordinator.run(definition.id,{},requestId,confirmed,active);
      if(!equal(a,await withinPlatformSignal(current,active)))throw new ProbeError("conflict");
      return Object.freeze({id,state:receipt.state==="reserved"||receipt.state==="running"?"running":receipt.state==="succeeded"?"passed":receipt.state==="failed"?"failed":"unknown",observedAt:receipt.observedAt,detail:receipt.evidence?.code??"receipt_pending",receiptId:receipt.id,requestId:receipt.requestId,...(receipt.evidence?{code:receipt.evidence.code}:{})});
    },
  });
}
