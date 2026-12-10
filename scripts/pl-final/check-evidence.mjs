import assert from 'node:assert/strict';
import {readFile,writeFile,access} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'output/pl-final/d');
const json=async path=>JSON.parse(await readFile(resolve(out,path),'utf8'));
const hash=value=>createHash('sha256').update(value).digest('hex');
export function validate(record,now=Date.now()){
 const {input,packed,storage,integration,boundaries,source,react}=record;
 const plain=value=>value.replace(/\u001b\[[0-9;]*m/g,'');
 const age=now-Date.parse(input.checkedAt);assert.ok(Number.isFinite(age)&&age>=-300000&&age<86400000,'Stale input evidence');
 assert.equal(hash(JSON.stringify(input.framework)),input.frameworkDigest);
 assert.equal(hash(JSON.stringify(input.design)),input.designDigest);
 assert.equal(hash(JSON.stringify(input.executionInputs)),input.executionDigest);
 assert.ok(input.framework.length>100&&input.executionInputs.length>30);
 assert.match(input.declaredDs.commit,/^[a-f0-9]{40}$/);assert.equal(packed.installation,'passed');
 assert.equal(packed.packages.length,7);assert.equal(new Set(packed.packages.map(p=>p.name)).size,7);
 assert.equal(storage.passed,true);assert.equal(storage.cases.length,13);
 for(const scenario of ['existing-budget-schema-column-upgrade','crashed-running-request-becomes-unknown-without-business-reexecution','configuration-profile-version-receipt-audit-atomic-rollback-and-commit','roles-state-receipt-audit-atomic-rollback-and-commit'])assert.ok(storage.cases.includes(scenario));
 assert.equal(integration.passed,true);assert.equal(integration.sourceDebug,false);
 for(const scenario of ['four-c3-exercises-durable-receipts','atlas-model-json-chat-sse-data-and-runos-through-paid-gate','hostile-origin-and-customer-on-workforce-route-zero-service-calls','packed-provider-authorized-read-and-whole-result-discard-after-revocation'])assert.ok(integration.cases.includes(scenario));
 assert.equal(boundaries.passed,true);assert.equal(boundaries.cases.length,5);
 const packageIdentity=packages=>packages.map(p=>[p.name,p.sha256]);
 assert.deepEqual(packageIdentity(integration.packages),packageIdentity(packed.packages));assert.deepEqual(packageIdentity(boundaries.packages),packageIdentity(packed.packages));
 assert.match(plain(source),/(?:# |\u2139 )tests 284\b/);assert.match(plain(source),/(?:# |\u2139 )fail 0\b/);
 assert.match(plain(react),/Tests\s+23 passed/);assert.ok(!/Unhandled Errors|\d+ failed/.test(plain(react)));
 assert.equal(record.storageCleanup.removed.length,2);assert.equal(record.consumerCleanup.removed.length,2);
}
const record={input:await json('final/input.json'),packed:await json('consumer/packed.json'),storage:await json('storage/result.json'),integration:await json('consumer/integration-result.json'),boundaries:await json('consumer/boundaries.json'),source:await readFile(resolve(out,'engineering/source-tests-final.txt'),'utf8').catch(()=>readFile(resolve(out,'engineering/source-tests.txt'),'utf8')),react:await readFile(resolve(out,'engineering/react-final.txt'),'utf8').catch(()=>readFile(resolve(out,'engineering/react.txt'),'utf8')),storageCleanup:await json('storage/cleanup.json'),consumerCleanup:await json('consumer/integration-cleanup.json')};
validate(record);
for(const pkg of record.packed.packages){let file=pkg.file;try{await access(file);}catch{file=resolve(record.packed.directory,'tarballs',basename(file));}assert.equal(hash(await readFile(file)),pkg.sha256);}
const negatives=[r=>{r.input.checkedAt='2000-01-01T00:00:00Z';},r=>{r.input.framework[0].sha256='0'.repeat(64);},r=>{r.storage.passed=false;},r=>{r.integration.sourceDebug=true;},r=>{r.integration.packages[0].sha256='0'.repeat(64);},r=>{r.boundaries.passed=false;},r=>{r.source=r.source.replace('tests 284','tests 283');},r=>{r.integration.cases=[];}];
for(const mutate of negatives){const changed=structuredClone(record);mutate(changed);assert.throws(()=>validate(changed),'Tampered evidence accepted');}
await writeFile(resolve(out,'final/evidence.json'),JSON.stringify({passed:true,checkedAt:new Date().toISOString(),inputDigest:record.input.frameworkDigest,executionDigest:record.input.executionDigest,negativeControls:negatives.length,packages:record.packed.packages.map(({name,sha256})=>({name,sha256})),scope:'Engineering candidate evidence only; browser walkthrough is recorded separately; not live or release acceptance'},null,2));
console.log('Final evidence identity, freshness, seven tarball hashes and eight tampering controls passed');
