import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const root=new URL('../../',import.meta.url);const files=['packages/framework-server/src/customer-app.ts','packages/framework-server/src/provisioning.ts','packages/framework-server/src/customer-delivery.ts','packages/framework/src/client/mutations.ts'];
const sources=await Promise.all(files.map(async p=>(await readFile(new URL(p,root),'utf8')).replace(/\s/g,'')));
export function checkWrites(app,provision,delivery,client){
 for(const text of ["cfg.environment!=='stable'","!sameOrigin(req)","awaitwrites.verifyStepUp(","awaitwrites.audit({...event,result:'attempt'})","latest.association.revision!==preconditions.revision","'unknown_outcome'","await authority.mutate("])assert.ok(app.includes(text.replace(/\s/g,'')),text);
 for(const text of ['timingSafeEqual','update(raw)','1048576','eventFingerprint(event)','ports.effects.apply(event,key)','await ports.effects.invalidate(event.workspace_id)','await ports.client.acknowledge','ports.inbox.complete'])assert.ok(provision.includes(text.replace(/\s/g,'')),text);
 for(const text of ["intent:'report'","await wait(() => invalidate(fact.workspaceId))","await wait(() => store.confirm(client.namespace, fact, receipt))","oidc.exchangeService(","cfg.environment!=='stable'"])assert.ok(delivery.includes(text.replace(/\s/g,'')),text);
 assert.ok(delivery.indexOf('awaitwait(()=>invalidate(fact.workspaceId))') < delivery.indexOf('awaitwait(()=>store.confirm(client.namespace,fact,receipt))'), 'Invalidate the workspace before confirming the outbox receipt');
 for(const text of ["if(busy)throw",'parseMutationPreconditions','parseMutationReceipt',"generation!==epoch","'unknown_outcome'"])assert.ok(client.includes(text.replace(/\s/g,'')),text);
 assert.ok(!/setInterval|setTimeout\([^,]*mutate|localStorage|sessionStorage|process\.env/.test(client));
}
checkWrites(...sources);
for(const [index,change] of [[0,s=>s.replace('awaitwrites.verifyStepUp(','await bypassStepUp(')],[0,s=>s.replace("awaitwrites.audit({...event,result:'attempt'})",'void 0')],[0,s=>s.replace('latest.association.revision!==preconditions.revision','false')],[1,s=>s.replaceAll('update(raw)','update(JSON.stringify(raw))')],[2,s=>s.replace("intent:'report'","intent:'reserve'")],[2,s=>s.replace('awaitwait(()=>invalidate(fact.workspaceId))','void 0')]]){const bad=[...sources];bad[index]=change(bad[index]);assert.throws(()=>checkWrites(...bad));}
console.log('PF07 write safety source controls and six mutations passed.');
