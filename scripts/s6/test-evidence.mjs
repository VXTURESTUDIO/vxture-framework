import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {verifyEvidence,root,out,hash} from './evidence.mjs';
const original=JSON.parse(await readFile(resolve(out,'manifest.json'),'utf8')),cases=[];
await verifyEvidence(original);
async function reject(name,change,override){const record=structuredClone(original);change(record);await assert.rejects(verifyEvidence(record,override??readFile),name);cases.push(name);}
await reject('source-byte-tampering-rejected',r=>{r.inputs[0].sha256='0'.repeat(64);});
await reject('tarball-tampering-rejected',r=>{r.packages[0].sha256='0'.repeat(64);});
await reject('partial-S6-cannot-be-labelled-complete',r=>{r.status='complete';});
await reject('external-task-cannot-be-silently-decremented',r=>{r.systemTasksRemaining=0;});
await reject('local-fixture-cannot-be-live-acceptance',r=>{r.liveAcceptance='passed';});
async function changedJson(name,file,change){const path=resolve(out,file),data=JSON.parse(await readFile(path,'utf8'));change(data);const bytes=Buffer.from(JSON.stringify(data));await reject(name,r=>{const item=r.evidence.find(i=>resolve(root,i.path)===path);assert.ok(item);item.sha256=hash(bytes);},async(file,encoding)=>resolve(file)===path?(encoding?bytes.toString():bytes):readFile(file,encoding));}
await changedJson('failed-row-cannot-borrow-parent-pass','page-matrix-first.json',r=>{r.checks[0].passed=false;});
await changedJson('production-failure-cannot-borrow-build-success','production.json',r=>{r.passed=false;});
await changedJson('source-debug-cannot-be-packed-evidence','consumer/integration-result.json',r=>{r.sourceDebug=true;});
await changedJson('unmounted-product-cannot-be-reported-adopted','vxtpl/adoption.json',r=>{r.adoption='adopted';});
await changedJson('unexpected-http-cannot-hide-among-negative-cases','ai-lifecycle-first.json',r=>{r.http.push({status:500,url:'http://127.0.0.1:4117/unexpected'});});
await writeFile(resolve(out,'negative-evidence.json'),JSON.stringify({passed:true,cases,scope:'In-memory evidence corruption; current source files and tarballs not changed'},null,2));
console.log('S6 evidence: positive check and',cases.length,'tamper/refusal checks passed.');
