import assert from 'node:assert/strict';
import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {resolve,relative,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
export const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'output/s6-acceptance');
export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const normalized=bytes=>bytes.includes(0)?bytes:bytes.toString('utf8').replaceAll('\r\n','\n');
export async function collect(base,directories){const files=[];async function walk(path){for(const e of await readdir(path,{withFileTypes:true})){if(['node_modules','dist','.next','output','.git'].includes(e.name))continue;const file=resolve(path,e.name);if(e.isDirectory())await walk(file);else if(!e.name.endsWith('.tsbuildinfo'))files.push({path:relative(base,file).replaceAll('\\','/'),sha256:hash(normalized(await readFile(file)))});}}for(const p of directories)await walk(resolve(base,p));return files.sort((a,b)=>a.path.localeCompare(b.path,'en'));}
export async function verifyEvidence(record,read=readFile){
 assert.equal(record.schemaVersion,1);assert.equal(record.batch,'S6');assert.equal(record.packages.length,7);
 assert.equal(record.systemStagesRemaining,1);assert.equal(record.systemTasksRemaining,4);assert.equal(record.originalMainBatchesRemaining,4);
 assert.notEqual(record.status,'complete');assert.equal(record.tasks.filter(t=>t.status==='complete').length,2);
 assert.ok(record.tasks.filter(t=>t.status!=='complete').every(t=>t.requires.length>0),'Outstanding acceptance must have a concrete prerequisite');
 for(const item of [...record.inputs,...record.evidence]){assert.ok(!isAbsolute(item.path)&&!item.path.split('/').includes('..'),'Evidence path escapes workspace');assert.equal(hash(item.normalized?normalized(await read(resolve(root,item.path))):await read(resolve(root,item.path))),item.sha256,'Changed input/evidence: '+item.path);}
 for(const p of record.packages)assert.equal(hash(await read(p.file)),p.sha256,'Changed tarball: '+p.name);
 assert.equal(record.validation.sourceTests,336);assert.equal(record.validation.reactTests,40);
 const json=async name=>JSON.parse(await read(resolve(out,name),'utf8'));
 for(const name of ['page-matrix-first.json','panels-second.json','ai-coauthor-first.json','ai-layout-first.json','ai-lifecycle-first.json','ai-supplement-first.json','ai-final-first.json','production.json','production-browser.json','consumer/boundaries.json','consumer/integration-result.json','storage/result.json','vxtpl/bindings.json']){
  const result=await json(name);assert.equal(result.passed,true,name);for(const key of ['checks','panels','views'])if(result[key])assert.ok(result[key].every(row=>typeof row!=='object'||row.passed!==false),name+' contains a failed row');for(const key of ['errors','pageErrors','consoleErrors'])if(result[key])assert.equal(result[key].length,0,name+' has runtime errors');
 }
 const final=await json('ai-final-first.json');assert.equal(final.http.length,0);assert.equal((await json('page-matrix-first.json')).httpErrors.length,0);
 const faults=(await json('ai-lifecycle-first.json')).http;assert.equal(faults.length,4);assert.deepEqual(faults.map(f=>f.status),[503,503,503,403]);
 assert.equal((await json('consumer/packed.json')).installation,'passed');assert.equal((await json('consumer/integration-result.json')).sourceDebug,false);
 assert.equal((await json('vxtpl/adoption.json')).typecheckExit,0);assert.equal((await json('vxtpl/adoption.json')).adoption,'not-mounted-unpublished-packages-and-product-migration-pending');
 assert.equal(record.liveAcceptance,'not-performed');assert.equal(record.visualApproval,'awaiting-user');assert.equal(record.publication,'not-performed');
 return true;
}
export async function captureEvidence(){
 await mkdir(out,{recursive:true});
 for(const name of ['page-matrix-first','panels-second','ai-coauthor-first','ai-layout-first','ai-lifecycle-first','ai-supplement-first','ai-final-first','production-browser']){
  const text=(await readFile(resolve(out,name+'.txt'),'utf8')).replaceAll('\r\n','\n'),start=text.indexOf('### Result\n');assert.ok(start>=0,'Missing browser result '+name);const result=JSON.parse(text.slice(start+11).split('\n### ')[0].trim());await writeFile(resolve(out,name+'.json'),JSON.stringify(result,null,2));
 }
 const packed=JSON.parse(await readFile(resolve(out,'consumer/packed.json'),'utf8'));
 const inputs=(await collect(root,['packages','tools/dev-showcase/src','examples/developer-site/app','examples/vxtpl-integration','scripts/s6','scripts/showcase','scripts/pl-final','tests'])).map(f=>({...f,normalized:true}));
 for(const path of ['package.json','pnpm-lock.yaml','tsconfig.base.json','release-policy.json'])inputs.push({path,sha256:hash(normalized(await readFile(resolve(root,path)))),normalized:true});
 const stage=JSON.parse(await readFile(resolve(root,'output/base-convergence/stage.json'),'utf8'));assert.equal(stage.status,0);
 const runtime=(await collect(root,['packages'])).filter(f=>/\.(tsx?|css)$/.test(f.path));const built=(await collect(stage.stage,['packages'])).filter(f=>/\.(tsx?|css)$/.test(f.path));assert.deepEqual(runtime,built,'Staged Framework differs from final sources');
 const names=['check-final.txt','test-first.txt','react-first.txt','production-build-first.txt','production-build-second.txt','production-build-third.txt','production-build-final.txt','production-check-final.txt','page-matrix-first.txt','page-matrix-first.json','panels-first.txt','panels-second.txt','panels-second.json',...['ai-coauthor-first','ai-layout-first','ai-lifecycle-first','ai-supplement-first','ai-final-first','production-browser'].flatMap(n=>[n+'.txt',n+'.json']),'production.json','external.json','release-preflight.txt','consumer/packed.json','consumer/boundaries.json','consumer/integration-result.json','consumer/integration-cleanup.json','storage/result.json','storage/cleanup.json','vxtpl/adoption.json','vxtpl/bindings.json','vxtpl/types.txt'];
 const evidence=[];for(const path of names)evidence.push({path:'output/s6-acceptance/'+path,sha256:hash(await readFile(resolve(out,path)))});
 const source=await readFile(resolve(out,'test-first.txt'),'utf8'),react=await readFile(resolve(out,'react-first.txt'),'utf8');assert.match(source,/tests 336[\s\S]*pass 336[\s\S]*fail 0/);assert.match(react,/Tests\s+40 passed/);
 const tasks=[{id:'S6-01',status:'complete',requires:[]},{id:'S6-02',status:'complete',requires:[]},{id:'S6-03',status:'awaiting-real-platform',requires:['Dedicated current registrations and two authorized product/plane identities','Real platform end-to-end receipts and revocation evidence']},{id:'S6-04',status:'candidate-verified-not-adopted',requires:['Reviewed published package versions','Actual vxtpl route/config/toolchain migration and old-code removal']},{id:'S6-05',status:'review-pack-ready',requires:['User visual acceptance of current complete review matrix']},{id:'S6-06',status:'release-prerequisites-open',requires:['Exact reviewed commit and current CI','Enforced private branch and Environment approval protections','Four-package release selection and acceptance readiness review']}];
 const record={schemaVersion:1,batch:'S6',status:'local-verification-delivered-external-acceptance-open',checkedAt:new Date().toISOString(),baseHead:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),dirtyWorkingTree:true,systemStagesRemaining:1,systemTasksRemaining:4,originalMainBatchesRemaining:4,tasks,validation:{sourceTests:336,reactTests:40},inputs,evidence,packages:packed.packages,liveAcceptance:'not-performed',visualApproval:'awaiting-user',publication:'not-performed',carriedDebt:['S2 existing DS 31 selected failures; no new all-DS-green claim','Release policy remains planned/private and currently lists App two packages; AI selection is not yet released']};
 await verifyEvidence(record);await writeFile(resolve(out,'manifest.json'),JSON.stringify(record,null,2));return record;
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(import.meta.filename)){if(process.argv.includes('--capture')){const r=await captureEvidence();console.log('S6 exact evidence captured:',r.inputs.length,'inputs,',r.evidence.length,'artifacts.');}else{await verifyEvidence(JSON.parse(await readFile(resolve(out,'manifest.json'),'utf8')));console.log('S6 evidence current and valid; four acceptance tasks remain open.');}}
