export type DiagnosticState = "not_configured" | "not_checked" | "running" | "passed" | "failed" | "unknown";
export interface DiagnosticCheck {
  readonly id:string; readonly label:string; readonly category:string; readonly purpose:string;
  readonly contract:string; readonly expected:string; readonly effect:"read"|"write"|"billable";
}
export interface DiagnosticObservation {
  readonly id:string;readonly state:DiagnosticState;readonly observedAt:string|null;readonly detail:string;
  readonly receiptId?:string;readonly code?:string;readonly requestId?:string;
}
/** Merge concurrent command replies/read-only recovery without regressing a known final receipt. */
export function retainDiagnosticObservation(history:readonly DiagnosticObservation[],next:DiagnosticObservation):readonly DiagnosticObservation[]{
 const prior=next.requestId?history.find(item=>item.id===next.id&&item.requestId===next.requestId):undefined;
 if(prior){
  const final=(state:DiagnosticState)=>state==="passed"||state==="failed";
  if(final(prior.state)&&!final(next.state))return history;
  // A durable final receipt outranks a client-clock pending timestamp for the same request.
  if((!final(next.state)||final(prior.state))&&prior.observedAt&&next.observedAt&&Date.parse(next.observedAt)<Date.parse(prior.observedAt))return history;
  if(final(prior.state)&&final(next.state)&&prior.state!==next.state)return history;
 }
 return Object.freeze([Object.freeze({...next}),...history.filter(item=>!(next.requestId&&item.id===next.id&&item.requestId===next.requestId))].slice(0,50));
}
/** One current conclusion per check. Keep local pending/unknown intent when a read has no receipt,
 * and never regress a final receipt for the same request because a late response arrives.
 */
export function currentDiagnosticObservations(snapshot:readonly DiagnosticObservation[],history:readonly DiagnosticObservation[]):ReadonlyMap<string,DiagnosticObservation>{
 const result=new Map<string,DiagnosticObservation>(snapshot.map(value=>[value.id,value]));
 for(const value of [...history].reverse()){
  const previous=result.get(value.id);
  if(previous?.requestId&&previous.requestId===value.requestId){result.set(value.id,retainDiagnosticObservation([previous],value)[0]!);continue;}
  if(value.requestId&&!previous?.requestId&&(value.state==="running"||value.state==="unknown")){result.set(value.id,value);continue;}
  if(previous?.observedAt&&value.observedAt&&Date.parse(previous.observedAt)>Date.parse(value.observedAt))continue;
  if(previous?.requestId&&!value.requestId)continue;
  result.set(value.id,value);
 }
 return result;
}
/** Shared human-readable conclusion; protocol codes remain evidence, not the only explanation. */
const diagnosticMessages:Readonly<Record<string,string>>=Object.freeze({
  "request_not_dispatched": "\u8bf7\u6c42\u5728\u672c\u5730\u51c6\u5907\u9636\u6bb5\u53d6\u6d88\u6216\u5931\u8d25\uff0c\u5c1a\u672a\u6d3e\u53d1\uff1b\u8bf7\u68c0\u67e5\u4f1a\u8bdd\u540e\u91cd\u65b0\u786e\u8ba4\u3002",
  "input_rejected_before_dispatch": "\u6837\u672c\u6216\u8bf7\u6c42\u53c2\u6570\u672a\u901a\u8fc7\u672c\u5730\u6821\u9a8c\uff1b\u8bf7\u6c42\u5c1a\u672a\u6d3e\u53d1\uff0c\u8bf7\u4fee\u6b63\u540e\u91cd\u65b0\u786e\u8ba4\u3002",
  "recovery_journal_unavailable": "\u6062\u590d\u8bb0\u5f55\u65e0\u6cd5\u53ef\u9760\u5199\u5165\uff0c\u8bf7\u6c42\u5c1a\u672a\u6d3e\u53d1\uff1b\u8bf7\u5148\u6062\u590d\u8bb0\u5f55\u5b58\u50a8\u3002",
  "verification_planned": "\u8be5\u9879\u81ea\u52a8\u9a8c\u8bc1\u5c1a\u5728\u89c4\u5212\u4e2d\uff1b\u4fdd\u7559\u9a8c\u6536\u8981\u6c42\uff0c\u5f53\u524d\u4e0d\u6267\u884c\u3002",
  "module_not_configured": "\u8be5\u80fd\u529b\u5c1a\u672a\u63a5\u5165\uff1b\u8bf7\u7531\u4ea7\u54c1\u5bbf\u4e3b\u5b8c\u6210\u5bf9\u5e94\u7ed1\u5b9a\u540e\u91cd\u65b0\u9884\u68c0\u3002",
  "cost_authorization_not_configured": "\u5c1a\u672a\u7ed1\u5b9a\u771f\u5b9e\u6210\u672c\u6388\u6743\uff1b\u672c\u6b21\u672a\u6d3e\u53d1\u8ba1\u8d39\u8c03\u7528\u3002",
  "cost_authorization_denied": "\u6210\u672c\u6388\u6743\u672a\u901a\u8fc7\uff1b\u8bf7\u6838\u5bf9\u9a8c\u6536\u8303\u56f4\u548c\u9884\u7b97\u540e\u91cd\u65b0\u786e\u8ba4\u3002",
  "policy_denied": "\u6267\u884c\u7b56\u7565\u6216\u6b21\u6570\u9884\u7b97\u672a\u901a\u8fc7\uff1b\u672c\u6b21\u672a\u6d3e\u53d1\u4e1a\u52a1\u8c03\u7528\u3002",
  "receipt_pending": "\u6700\u7ec8\u56de\u6267\u5c1a\u672a\u786e\u8ba4\uff1b\u53ea\u80fd\u67e5\u8be2\u539f\u8bf7\u6c42\uff0c\u4e0d\u80fd\u91cd\u590d\u6267\u884c\u3002",
  "receipt_persistence_unconfirmed": "\u7ed3\u679c\u6301\u4e45\u5316\u5c1a\u672a\u786e\u8ba4\uff1b\u8bf7\u67e5\u8be2\u539f\u8bf7\u6c42\u56de\u6267\uff0c\u4e0d\u8981\u91cd\u8dd1\u3002",
  "original_request_recovery_required": "\u53d1\u73b0\u5c1a\u672a\u5904\u7406\u7684\u539f\u8bf7\u6c42\uff1b\u8bf7\u5148\u67e5\u8be2\u5e76\u786e\u8ba4\u5176\u6700\u7ec8\u56de\u6267\u3002",
  "receipt_history_unavailable": "\u56de\u6267\u5386\u53f2\u6682\u4e0d\u53ef\u8bfb\uff1b\u6062\u590d\u8bfb\u53d6\u524d\u4e0d\u80fd\u636e\u6b64\u5224\u65ad\u672a\u6267\u884c\u3002",
  "runos_skill_distributed": "Skill\u5206\u53d1\u6821\u9a8c\u901a\u8fc7\uff1b\u8fd9\u4e0d\u4ee3\u8868Skill\u4e1a\u52a1\u6267\u884c\u5df2\u5b8c\u6210\u3002",
  "runos_distribution_integrity_unconfirmed": "Skill\u5206\u53d1\u5b8c\u6574\u6027\u5c1a\u672a\u786e\u8ba4\uff1b\u8bf7\u6838\u5bf9\u539f\u5206\u53d1\u8bb0\u5f55\u4e0e\u5305\u6458\u8981\u3002",
  "runos_input_schema_mismatch": "\u5de5\u5177\u8f93\u5165\u4e0d\u7b26\u5408\u5f53\u524d\u89c4\u8303\uff1b\u8bf7\u91cd\u65b0\u8bfb\u53d6\u8303\u56f4\u5e76\u4fee\u6b63\u6837\u672c\u3002",
  "runos_output_schema_mismatch": "\u5de5\u5177\u8fd4\u56de\u4e0d\u7b26\u5408\u8f93\u51fa\u89c4\u8303\uff1b\u8bf7\u6838\u5bf9\u539f\u8c03\u7528\u7ed3\u679c\uff0c\u4e0d\u8981\u91cd\u8dd1\u3002",
  "runos_outcome_report_unconfirmed": "\u5de5\u5177\u7ed3\u679c\u4e0a\u62a5\u5c1a\u672a\u786e\u8ba4\uff1b\u8bf7\u67e5\u8be2\u539f\u4efb\u52a1\u56de\u6267\u3002",
  "runos_contract_failure_report_unconfirmed": "\u5de5\u5177\u89c4\u8303\u6821\u9a8c\u5931\u8d25\u7684\u4e0a\u62a5\u5c1a\u672a\u786e\u8ba4\uff1b\u8bf7\u6838\u5bf9\u539f\u4efb\u52a1\u3002",
  "explicit_verification_required": "\u5c1a\u672a\u6267\u884c\uff1b\u8bf7\u8fdb\u5165\u5bf9\u5e94\u9a8c\u8bc1\u5de5\u4f5c\u533a\uff0c\u786e\u8ba4\u76ee\u6807\u548c\u6837\u672c\u540e\u6267\u884c\u3002",
  "customer_exchange_binding_required": "\u5c1a\u672a\u7ed1\u5b9a\u72ec\u7acb\u5ba2\u6237\u8eab\u4efd\u6362\u7968\uff1b\u5458\u5de5\u51ed\u636e\u4e0d\u80fd\u66ff\u4ee3\u5ba2\u6237\u8eab\u4efd\u3002",
  "customer_identity_binding_required": "\u5c1a\u672a\u7ed1\u5b9a\u72ec\u7acb\u5ba2\u6237\u9a8c\u6536\u4f1a\u8bdd\uff1b\u8bf7\u7531\u5bbf\u4e3b\u63d0\u4f9b\u53ef\u4fe1\u5ba2\u6237\u8303\u56f4\u3002",
  "product_qualification_required": "\u5c1a\u672a\u53d6\u5f97\u5f53\u524d\u4ea7\u54c1\u8fd0\u8425\u8d44\u683c\uff1b\u8bf7\u6838\u5bf9\u5458\u5de5\u8ba4\u8bc1\u4e0e\u5e73\u53f0\u6388\u6743\u3002",
  "lifecycle_not_applicable": "\u5f53\u524d\u751f\u547d\u5468\u671f\u4e0d\u9002\u7528\u6b64\u9879\uff1b\u4e0d\u80fd\u89c6\u4e3a\u5f00\u901a\u9a8c\u8bc1\u901a\u8fc7\u3002",
  "configuration_incomplete": "\u5bbf\u4e3b\u63a5\u5165\u914d\u7f6e\u4e0d\u5b8c\u6574\uff1b\u8bf7\u6838\u5bf9\u53ef\u4fe1\u7ed1\u5b9a\u548c\u5df2\u542f\u7528\u80fd\u529b\u3002",
  "configuration_unavailable": "\u63a5\u5165\u914d\u7f6e\u6682\u4e0d\u53ef\u8bfb\uff1b\u6062\u590d\u8bfb\u53d6\u540e\u91cd\u65b0\u9884\u68c0\u3002",
  "identity_unavailable": "\u5f53\u524d\u8eab\u4efd\u6216\u4f1a\u8bdd\u4e0d\u53ef\u7528\uff1b\u8bf7\u91cd\u65b0\u8ba4\u8bc1\u540e\u9884\u68c0\u3002",
  "context_changed": "\u6267\u884c\u671f\u95f4\u8eab\u4efd\u3001\u8303\u56f4\u6216\u6388\u6743\u5df2\u53d8\u5316\uff1b\u8bf7\u67e5\u8be2\u539f\u8bf7\u6c42\uff0c\u7981\u6b62\u91cd\u590d\u6267\u884c\u3002",
  "outcome_unconfirmed": "\u539f\u8bf7\u6c42\u7ed3\u679c\u5c1a\u672a\u786e\u8ba4\uff1b\u8bf7\u67e5\u8be2\u539f\u56de\u6267\uff0c\u4e0d\u8981\u91cd\u590d\u6267\u884c\u3002",
  "verification_outcome_unknown": "\u539f\u8bf7\u6c42\u7ed3\u679c\u5c1a\u672a\u786e\u8ba4\uff1b\u8bf7\u67e5\u8be2\u539f\u56de\u6267\uff0c\u4e0d\u8981\u91cd\u590d\u6267\u884c\u3002",
  "observation_unavailable": "\u672c\u9879\u89c2\u6d4b\u6682\u4e0d\u53ef\u7528\uff1b\u8bf7\u5237\u65b0\u72b6\u6001\uff0c\u4e0d\u80fd\u636e\u6b64\u8ba4\u5b9a\u670d\u52a1\u6b63\u5e38\u3002",
  "probe_unavailable": "\u672c\u9879\u6838\u9a8c\u6682\u4e0d\u53ef\u7528\uff1b\u8bf7\u6062\u590d\u63a5\u5165\u7ed1\u5b9a\u540e\u91cd\u65b0\u9884\u68c0\u3002",
  "provisioning_changed_after_ack": "ACK\u4e4b\u540e\u5f00\u901a\u4e8b\u5b9e\u53d1\u751f\u53d8\u5316\uff1b\u8bf7\u6838\u5bf9\u539f\u5e8f\u5217\u4e0e\u56de\u6267\u3002",
  "usage_replay_mismatch": "\u539f\u4e8b\u5b9e\u7684\u5e42\u7b49\u56de\u6267\u4e0d\u4e00\u81f4\uff1b\u8bf7\u6838\u5bf9\u4e1a\u52a1\u8d26\u672c\u4e0e\u539f\u8bf7\u6c42\u3002",
  "usage_replay_unconfirmed": "\u539f\u4e8b\u5b9e\u7684\u5e42\u7b49\u56de\u6267\u5c1a\u672a\u786e\u8ba4\uff1b\u8bf7\u7ee7\u7eed\u5bf9\u8d26\uff0c\u52ff\u91cd\u590d\u8ba1\u91cf\u3002",
  "gauge_timestamp_mismatch": "\u6c34\u4f4d\u56de\u6267\u65f6\u95f4\u4e0d\u5339\u914d\uff1b\u8bf7\u6838\u5bf9\u91c7\u96c6\u65f6\u95f4\u4e0e\u539f\u8bf7\u6c42\u3002",
  "atlas_model_binding_mismatch": "\u8fd4\u56de\u6a21\u578b\u4e0e\u6388\u6743\u76ee\u6807\u4e0d\u5339\u914d\uff1b\u8bf7\u6838\u5bf9\u539f\u8c03\u7528\u7684\u6a21\u578b\u5f52\u56e0\u3002",
  "runos_execution_binding_mismatch": "\u5de5\u5177\u8c03\u7528\u5f52\u56e0\u4e0e\u6388\u6743\u76ee\u6807\u4e0d\u5339\u914d\uff1b\u8bf7\u6838\u5bf9\u539f\u4efb\u52a1\u3002"
});
export function diagnosticExplanation(value:DiagnosticObservation):string {
 const code=value.code??value.detail;
 if(Object.hasOwn(diagnosticMessages,code))return diagnosticMessages[code]!;
 const fallback:Record<DiagnosticState,string>={"not_configured": "\u670d\u52a1\u5c1a\u672a\u63a5\u5165\uff0c\u8bf7\u5b8c\u6210\u5bbf\u4e3b\u7ed1\u5b9a\u3002", "not_checked": "\u5c1a\u672a\u6838\u9a8c\uff0c\u8bf7\u5148\u8bfb\u53d6\u9a8c\u6536\u8303\u56f4\u3002", "running": "\u8bf7\u6c42\u5df2\u53d1\u8d77\uff0c\u7b49\u5f85\u6700\u7ec8\u56de\u6267\u3002", "passed": "\u672c\u9879\u6838\u9a8c\u5df2\u901a\u8fc7\uff1b\u7ed3\u679c\u4ec5\u9002\u7528\u4e8e\u5f53\u524d\u8303\u56f4\u3002", "failed": "\u672c\u9879\u6838\u9a8c\u672a\u901a\u8fc7\uff0c\u8bf7\u6838\u5bf9\u6388\u6743\u3001\u8f93\u5165\u4e0e\u539f\u8bf7\u6c42\u56de\u6267\u3002", "unknown": "\u539f\u8bf7\u6c42\u7ed3\u679c\u5f85\u786e\u8ba4\uff1b\u8bf7\u67e5\u8be2\u539f\u56de\u6267\uff0c\u4e0d\u8981\u91cd\u590d\u6267\u884c\u3002"};
 return fallback[value.state];
}

export interface OperationsDiagnosticsSnapshot {
  readonly schemaVersion:1;readonly scopeKey:string;readonly generation:number;readonly observedAt:string;
  readonly observations:readonly DiagnosticObservation[];
  readonly runtime:{readonly startedAt:string;readonly uptimeSeconds:number;readonly pending:number|null;readonly unknown:number|null;readonly outbox:number|null;readonly lastFailure:string|null};
}
export const OPERATIONS_DIAGNOSTIC_CHECKS:readonly DiagnosticCheck[]=Object.freeze([
  {id:"c1.registration",label:"\u6ce8\u518c\u4e0e\u53ef\u4fe1\u7ed1\u5b9a",category:"\u8d26\u53f7\u4e0e\u51c6\u5165",purpose:"\u68c0\u67e5\u5f53\u524d\u90e8\u7f72\u7684\u5e73\u53f0\u6ce8\u518c\u7ed1\u5b9a\u4e0e\u8ba4\u8bc1\u901a\u9053\uff0c\u4e0d\u8bfb\u53d6\u6216\u5c55\u793a\u5bc6\u94a5\u3002",contract:"OIDC discovery / trusted registration",expected:"issuer\u3001\u56de\u8c03\u5730\u5740\u53ca\u53cc\u5e73\u9762\u7ed1\u5b9a\u4e00\u81f4\uff0c\u51ed\u636e\u53ea\u7531\u5bbf\u4e3b\u4fdd\u7ba1\u3002",effect:"read"},
  {id:"c1.session",label:"\u5ba2\u6237\u4f1a\u8bdd\u4e0e\u64a4\u9500",category:"\u8d26\u53f7\u4e0e\u51c6\u5165",purpose:"\u9a8c\u8bc1\u5ba2\u6237\u57df\u4f1a\u8bdd\u3001\u4e2d\u592e\u64a4\u9500\u4e0e\u8fc7\u671f\u5904\u7406\u3002",contract:"OIDC / customer session",expected:"\u4ec5\u5f53\u524d\u5ba2\u6237\u4f1a\u8bdd\u53ef\u7528\uff1b\u5931\u6548\u4f1a\u8bdd\u62d2\u7edd\uff0c\u5ba2\u6237\u4f1a\u8bdd\u4e0d\u80fd\u8bbf\u95ee\u8fd0\u8425\u7aef\u3002",effect:"read"},
  {id:"workforce.access",label:"\u4ea7\u54c1\u8fd0\u8425\u51c6\u5165",category:"\u8d26\u53f7\u4e0e\u51c6\u5165",purpose:"\u786e\u8ba4\u5f53\u524d\u5458\u5de5\u5bf9\u672c\u4ea7\u54c1\u7684\u5b9e\u65f6\u8fd0\u8425\u8d44\u683c\u3002",contract:"POST /oidc/operations/access",expected:"product/subject\u56de\u663e\u5339\u914d\uff0cauthorized\u53carevision\u53ef\u6838\u9a8c\u3002",effect:"read"},
  {id:"workforce.members",label:"\u5458\u5de5\u76ee\u5f55\u4e00\u81f4\u6027",category:"\u8d26\u53f7\u4e0e\u51c6\u5165",purpose:"\u6309\u5b8c\u6574\u5206\u9875\u68c0\u67e5\u76ee\u5f55\u53ca\u672c\u5730\u8d44\u683c\u955c\u50cf\u3002",contract:"POST /oidc/operations/members",expected:"\u6240\u6709\u5206\u9875\u4fee\u8ba2\u4e00\u81f4\uff0cowner\u6570\u91cf\u5339\u914d\uff1b\u4e0d\u4ee5\u4e0d\u5b8c\u6574\u5feb\u7167\u6e05\u7406\u6210\u5458\u3002",effect:"read"},
  {id:"c2.entitlements",label:"\u5546\u4e1a\u6743\u76ca\u8bfb\u53d6",category:"\u5546\u4e1a\u4e0e\u751f\u547d\u5468\u671f",purpose:"\u9a8c\u8bc1\u4ea7\u54c1\u4e0e\u5de5\u4f5c\u7a7a\u95f4\u7ed1\u5b9a\u3001\u5546\u4e1a\u4e8b\u5b9e\u53ca\u7f13\u5b58\u56f4\u680f\u3002",contract:"GET /platform/entitlements",expected:"\u5f52\u5c5e\u56de\u663e\u6b63\u786e\uff0c45\u79d2\u7f13\u5b58\u4e0d\u56de\u586b\u5931\u6548\u6570\u636e\uff0c\u4e0d\u6df7\u5165\u4ea7\u54c1\u529f\u80fd\u89e3\u91ca\u3002",effect:"read"},
  {id:"c3.provisioning",label:"\u5f00\u901a\u76ee\u5f55\u4e0e\u5e8f\u5217",category:"\u5546\u4e1a\u4e0e\u751f\u547d\u5468\u671f",purpose:"\u68c0\u67e5\u90e8\u7f72\u901a\u9053\u4e0e\u5b8c\u6574\u5f00\u901a\u76ee\u5f55\u3002",contract:"GET /platform/provisioning",expected:"stable\u751f\u547d\u5468\u671f\u9002\u7528\uff1bseq/tenant\u951a\u70b9\u4e00\u81f4\uff0c\u975estable\u4e0d\u5192\u62a5\u5f00\u901a\u6210\u529f\u3002",effect:"read"},
  {id:"c3.ack",label:"\u5f00\u901a\u56de\u6267",category:"\u5546\u4e1a\u4e0e\u751f\u547d\u5468\u671f",purpose:"\u5728\u9694\u79bb\u9a8c\u6536\u5de5\u4f5c\u7a7a\u95f4\u9a8c\u8bc1\u4e1a\u52a1\u6548\u679c\u4e0eACK\u95ed\u73af\u3002",contract:"POST /provisioning/ack",expected:"\u4e1a\u52a1\u6548\u679c\u5b8c\u6210\u540eACK\uff0cbound/current_seq\u4e00\u81f4\uff1b\u672a\u77e5\u7ed3\u679c\u6309\u539f\u56de\u6267\u6062\u590d\u3002",effect:"write"},
  {id:"c3.report",label:"\u7528\u91cf\u4e0a\u62a5\u4e0e\u5bf9\u8d26",category:"\u5546\u4e1a\u4e0e\u751f\u547d\u5468\u671f",purpose:"\u9a8c\u8bc1\u4e1a\u52a1\u4e8b\u5b9e\u3001outbox\u3001\u56fa\u5b9a\u5e42\u7b49\u952e\u4e0e\u7528\u91cf\u56de\u6267\u3002",contract:"POST /usage/consume \u00b7 intent=report",expected:"\u91cd\u590d\u4e0a\u62a5\u4e0d\u91cd\u590d\u8ba1\u91cf\uff1bevent_id\u5141\u8bb8\u5951\u7ea6\u89c4\u5b9a\u7684\u7f3a\u5931\uff0c\u7f13\u5b58\u5148\u5931\u6548\u518d\u786e\u8ba4\u3002",effect:"write"},
  {id:"c3.reserve",label:"\u4e8b\u524d\u989d\u5ea6\u9884\u7559",category:"\u5546\u4e1a\u4e0e\u751f\u547d\u5468\u671f",purpose:"\u9a8c\u8bc1\u786c\u9650\u62d2\u7edd\u4e0e\u4e8b\u540e\u4e0a\u62a5\u533a\u5206\u3002",contract:"POST /usage/consume \u00b7 intent=reserve",expected:"\u989d\u5ea6\u4e0d\u8db3409\u3001consumed=0\uff1b\u62d2\u7edd\u540e\u4e0d\u5f97\u6267\u884c\uff0c\u4e0d\u6392\u961f\u76f2\u91cd\u653e\u3002",effect:"write"},
  {id:"c3.gauge",label:"\u7edd\u5bf9\u7528\u91cf\u6c34\u4f4d",category:"\u5546\u4e1a\u4e0e\u751f\u547d\u5468\u671f",purpose:"\u9a8c\u8bc1\u65f6\u95f4\u6233\u548c\u8f83\u65b0\u6c34\u4f4d\u8986\u76d6\u89c4\u5219\u3002",contract:"PUT /usage/gauge",expected:"applied\u53cavalue/observed_at\u56de\u663e\u6b63\u786e\uff0c\u4e0d\u8ba9\u65e7\u6c34\u4f4d\u8986\u76d6\u65b0\u6570\u636e\u3002",effect:"write"},
  {id:"atlas.catalog",label:"\u5408\u540c\u4e0e\u6a21\u578b\u76ee\u5f55",category:"\u667a\u80fd\u80fd\u529b",purpose:"\u8bfb\u53d6\u9519\u8bef\u5408\u540c\u3001\u6a21\u578b\u4e0e\u8def\u7531\u80fd\u529b\u3002",contract:"/.well-known/vxture-contract \u00b7 /v1/models \u00b7 /v1/model-routes",expected:"c1\u6307\u7eb9\u4e00\u81f4\uff0c\u8def\u7531\u652f\u6301\u5de5\u5177/\u601d\u8003/\u4e0a\u4e0b\u6587\u80fd\u529b\u660e\u786e\u3002",effect:"read"},
  {id:"atlas.chat",label:"\u6309\u8def\u7531\u8c03\u7528",category:"\u667a\u80fd\u80fd\u529b",purpose:"\u663e\u5f0f\u9a8c\u6536JSON/SSE\u3001\u5de5\u5177\u8c03\u7528\u4e0ereasoning\u7eed\u63a5\u3002",contract:"POST /v1/chat",expected:"task\u5f52\u56e0\u5339\u914d\uff1b\u6d41\u6210\u529f\u987bdone+[DONE]\uff1b\u53ef\u6062\u590d\u9519\u8bef\u4e0d\u541e\u6389\u6700\u7ec8usage\u3002",effect:"billable"},
  {id:"atlas.data",label:"\u5d4c\u5165\u3001\u89e3\u6790\u4e0e\u91cd\u6392",category:"\u667a\u80fd\u80fd\u529b",purpose:"\u663e\u5f0f\u9a8c\u6536A1/A2/A3\u6570\u636e\u9762\u4e0e\u4efb\u52a1\u7ed3\u679c\u7ed3\u6784\u3002",contract:"POST /v1/embed \u00b7 /v1/parse \u00b7 /v1/rerank",expected:"workspace/task\u5f52\u56e0\u5339\u914d\uff1b\u5411\u91cf\u3001\u9875\u9762\u3001\u5019\u9009ID\u5b8c\u6574\uff0c\u65e0\u91cd\u590d\u8ba1\u91cf\u3002",effect:"billable"},
  {id:"runos.manifest",label:"\u534f\u8bae\u4e0e\u76ee\u5f55",category:"\u667a\u80fd\u80fd\u529b",purpose:"\u68c0\u67e5MCP\u7248\u672c\u534f\u5546\u3001\u56db\u5de5\u5177\u53ca\u5b8c\u6574\u679a\u4e3e\u3002",contract:"/.well-known/vxture-tools \u00b7 POST /v1/mcp",expected:"RPC ID\u5bf9\u5e94\uff0c\u8de8\u9875total\u4e00\u81f4\uff0c\u5b8c\u6574\u679a\u4e3e\u4e0d\u6f0f\u9879\uff1b\u76ee\u5f55\u8bfb\u53d6\u4e0d\u6267\u884c\u80fd\u529b\u3002",effect:"read"},
  {id:"runos.execution",label:"\u5de5\u5177\u6267\u884c\u4e0e\u5206\u53d1",category:"\u667a\u80fd\u80fd\u529b",purpose:"\u9694\u79bb\u9a8c\u6536\u6267\u884c\u3001Skill\u5206\u53d1\u53ca\u59d4\u6258\u5f52\u56e0\u3002",contract:"runos_resolve / runos_invoke / runos_report_outcome",expected:"executed\u4e0edistributed\u533a\u5206\uff1btask/call\u4e00\u81f4\uff0c\u8d85\u65f6\u4e0d\u81ea\u52a8\u91cd\u590d\u5de5\u5177\u52a8\u4f5c\u3002",effect:"billable"},
  {id:"provider.visibility",label:"\u5171\u4eab\u8d44\u6e90\u53ef\u89c1\u6027",category:"\u6388\u6743\u4e0e\u6cbb\u7406",purpose:"\u68c0\u7d22\u524d\u9a8c\u8bc1\u53ef\u89c1\u8d44\u6e90\u4e0escope\uff0c\u5931\u6548\u540e\u6574\u4efd\u7ed3\u679c\u62d2\u7edd\u3002",contract:"GET /platform/sharing/visible-set",expected:"\u4ec5\u8d44\u4ea7\u63d0\u4f9b\u65b9\u8bfb\u53d6\uff1bapply\u5305\u542bretrieve\uff0c\u8fc7\u671f/\u64a4\u9500\u4e0d\u8fd4\u56de\u65e7\u6388\u6743\u3002",effect:"read"},
  {id:"configuration.read",label:"\u914d\u7f6e\u751f\u6548\u94fe",category:"\u6388\u6743\u4e0e\u6cbb\u7406",purpose:"\u68c0\u67e5schema\u3001\u5c42\u7ea7\u5408\u5e76\u3001\u6765\u6e90\u89e3\u91ca\u53ca\u751f\u6548\u7248\u672c\u3002",contract:"Configuration view / effective / history",expected:"\u8bbe\u7f6e\u548c\u5b9e\u9645\u6267\u884c\u4f7f\u7528\u540c\u4e00\u6c42\u503c\u5668\uff1b\u654f\u611f\u9879\u4e0d\u8fdb\u5165\u666e\u901a\u914d\u7f6e\u3002",effect:"read"},
  {id:"permissions.read",label:"\u672c\u5730\u89d2\u8272\u4e0e\u6267\u884c\u6743\u9650",category:"\u6388\u6743\u4e0e\u6cbb\u7406",purpose:"\u68c0\u67e5\u5e73\u53f0\u8d44\u683c\u3001\u672c\u5730\u52a8\u4f5c\u53ca\u8d44\u6e90\u8303\u56f4\u6c42\u4ea4\u3002",contract:"Product roles / permission resolver",expected:"\u65e0owner\u5168\u6743\u7ed5\u8fc7\uff0c\u52a8\u4f5c\u96c6\u5408\u4e0erevision\u53ef\u6838\u5bf9\u3002",effect:"read"},
  {id:"audit.read",label:"\u5ba1\u8ba1\u4e0e\u56de\u6267\u6062\u590d",category:"\u6388\u6743\u4e0e\u6cbb\u7406",purpose:"\u8bfb\u53d6\u8303\u56f4\u5185\u5ba1\u8ba1\u3001\u672a\u77e5\u56de\u6267\u53caoutbox\u72b6\u6001\u3002",contract:"Audit query / probe receipt / reconcile",expected:"\u6e38\u6807\u548c\u6743\u9650\u56f4\u680f\u6709\u6548\uff0c\u5ba1\u8ba1\u53ef\u8ffd\u6eaf\uff1bunknown\u4e0d\u88ab\u5f53\u4f5c\u5931\u8d25\u91cd\u8dd1\u3002",effect:"read"},
  {id:"c1.exchange",label:"\u7528\u6237\u8eab\u4efd\u6362\u7968",category:"\u8d26\u53f7\u4e0e\u51c6\u5165",purpose:"\u7528\u5f53\u524d\u5df2\u9a8c\u8bc1\u4e3b\u4f53\u6362\u53d6\u76ee\u6807\u670d\u52a1\u7684\u77ed\u671f\u7968\u636e\uff0c\u4e0d\u628a\u539f\u59cb\u7968\u636e\u66b4\u9732\u5230\u6d4f\u89c8\u5668\u3002",contract:"POST /oidc/token \u00b7 token exchange",expected:"issuer\u3001audience\u3001act\u3001mode\u3001scope\u4e0e\u4e3b\u4f53/\u7a7a\u95f4\u5339\u914d\uff1b\u4e0d\u9000\u56de\u5176\u4ed6\u8eab\u4efd\u6216service\u6388\u6743\u3002",effect:"read"},
  {id:"atlas.model",label:"\u6309\u6a21\u578b\u8c03\u7528",category:"\u667a\u80fd\u80fd\u529b",purpose:"\u4ece\u5f53\u524d\u8c03\u7528\u65b9\u6388\u6743\u6a21\u578b\u76ee\u5f55\u9009\u62e9modelCode\uff0c\u4f7f\u7528\u4e0e\u8def\u7531\u9a8c\u6536\u76f8\u540c\u7684\u6837\u672c\u3002",contract:"POST /v1/chat \u00b7 modelCode",expected:"\u8bb0\u5f55\u8bf7\u6c42\u6a21\u578b\u548c\u5b9e\u9645\u670d\u52a1\u6a21\u578b\uff1b\u4e0e\u8def\u7531\u8c03\u7528\u5206\u522b\u8ba1\u5165\u660e\u786e\u7684UTC\u65e5\u9884\u7b97\uff0c\u4e0d\u9690\u5f0f\u91cd\u8bd5\u3002",effect:"billable"},
]);

for(const check of OPERATIONS_DIAGNOSTIC_CHECKS)Object.freeze(check);

/** Presentation destinations do not grant execution authority. */
export type DiagnosticWorkbench = "metering" | "quota" | "resources" | "models" | "tools";
export const DIAGNOSTIC_WORKBENCH: Readonly<Record<string, DiagnosticWorkbench>> = Object.freeze({
  "c3.ack": "metering", "c3.report": "metering", "c3.reserve": "quota", "c3.gauge": "resources",
  "atlas.chat": "models", "atlas.model": "models", "atlas.data": "models",
  "runos.execution": "tools",
});
export interface CapabilityVerificationContext {
  /** Display only: host selects and authorizes the acceptance scope. */
  readonly scopeLabel: string;
  readonly scopeKey: string;
  readonly generation: number;
  readonly options: readonly { readonly id: string; readonly label: string }[];
  readonly budgetLabel: string;
  readonly ready: boolean;
  /** Server derives this from the registered definition, never from a browser flag. */
  readonly canReconcile?: boolean;
  readonly canDescribe?: boolean;
}
export interface CapabilityVerificationTarget {
 readonly id:string;readonly label:string;readonly operation?:string;readonly version?:string;
 readonly inputSchema:Readonly<Record<string,unknown>>|boolean|null;
}
export interface CapabilityVerificationInput {
  readonly target: string;
  readonly sample: string;
}

/** Product/platform boundary catalog; local governance stays in its own operations pages. */
export type IntegrationDomain = "identity" | "operations" | "commercial" | "models" | "tools" | "sharing";
export const INTEGRATION_DOMAINS:readonly {readonly id:IntegrationDomain;readonly label:string;readonly description:string}[]=Object.freeze([
 {id:"identity",label:"\u8eab\u4efd\u8ba4\u8bc1",description:"\u5ba2\u6237\u767b\u5f55\u3001\u4f1a\u8bdd\u3001\u64a4\u9500\u4e0e\u8eab\u4efd\u6362\u7968"},
 {id:"commercial",label:"\u6743\u76ca\u8ba1\u91cf",description:"\u5ba2\u6237\u5546\u4e1a\u6743\u76ca\u3001\u5f00\u901a\u540c\u6b65\u3001\u8ba1\u91cf\u4e0e\u8d44\u6e90\u6c34\u4f4d"},
 {id:"models",label:"\u6a21\u578b\u670d\u52a1",description:"Atlas\u534f\u8bae\u3001\u6388\u6743\u6a21\u578b\u3001\u8def\u7531\u4e0e\u771f\u5b9e\u8c03\u7528"},
 {id:"tools",label:"\u5de5\u5177\u670d\u52a1",description:"Runos\u534f\u8bae\u3001\u80fd\u529b\u76ee\u5f55\u3001\u6267\u884c\u4e0e\u6280\u80fd\u5206\u53d1"},
 {id:"sharing",label:"\u8d44\u6e90\u5171\u4eab",description:"\u8d44\u4ea7\u63d0\u4f9b\u65b9\u6d88\u8d39\u5e73\u53f0\u53ef\u89c1\u96c6\u5e76\u5b9e\u65bd\u8d44\u6e90\u9694\u79bb"},
 {id:"operations",label:"\u8fd0\u8425\u6388\u6743",description:"\u72ec\u7acb\u5458\u5de5\u8ba4\u8bc1\u57df\u3001\u4ea7\u54c1\u8fd0\u8425\u51c6\u5165\u4e0e\u6210\u5458\u76ee\u5f55"},
].map(domain=>Object.freeze(domain)) as {readonly id:IntegrationDomain;readonly label:string;readonly description:string}[]);
export function integrationDomain(id:string):IntegrationDomain|null {
 if(id.startsWith("c1."))return "identity";
 if(id.startsWith("workforce."))return "operations";
 if(id.startsWith("c2.")||id.startsWith("c3."))return "commercial";
 if(id.startsWith("atlas."))return "models";
 if(id.startsWith("runos."))return "tools";
 if(id.startsWith("provider."))return "sharing";
 return null;
}
export const PLATFORM_INTEGRATION_CHECKS=Object.freeze(OPERATIONS_DIAGNOSTIC_CHECKS.filter(c=>integrationDomain(c.id)!==null));

/** Source product is metadata, never part of a task title. */
export function diagnosticSource(id:string):"Atlas"|"Runos"|null {return id.startsWith("atlas.")?"Atlas":id.startsWith("runos.")?"Runos":null;}

/** Important checks retained until their dedicated end-to-end executor is assembled.
 * This describes Framework automation coverage, not absence of the platform protocol.
 */
export const PLANNED_VERIFICATION_IDS:readonly string[]=Object.freeze([]);
