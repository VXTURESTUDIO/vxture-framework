import {execFileSync, spawnSync} from 'node:child_process';
import {readdir, readFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'output/s6-acceptance');
await mkdir(out,{recursive:true});
const gh=args=>{const r=spawnSync('gh',args,{encoding:'utf8',windowsHide:true,timeout:30000});return {exit:r.status,stdout:r.stdout.trim(),stderr:r.stderr.trim()};};
const policy=JSON.parse(await readFile(resolve(root,'release-policy.json'),'utf8'));
const repository=policy.repository;
const gates={repository:gh(['api','repos/'+repository,'--jq','{private,default_branch,visibility}']),environment:gh(['api','repos/'+repository+'/environments/'+policy.environment]),protection:gh(['api','repos/'+repository+'/branches/main/protection']),rulesets:gh(['api','repos/'+repository+'/rulesets']),pullRequests:gh(['pr','list','--repo',repository,'--state','open','--json','number,url,headRefOid,headRefName,isDraft,reviewDecision']),mainChecks:gh(['api','repos/'+repository+'/commits/main/check-runs','--jq','{total_count,checks:[.check_runs[]|{name,status,conclusion,head_sha,html_url}]}'])};
const observations=[];
for(const origin of ['https://vxtpl.vxture.com','https://yucer.vxture.com']){
 try{const r=await fetch(origin+'/auth/session',{redirect:'manual',signal:AbortSignal.timeout(15000)});let state=null;try{const b=await r.json();state={status:b.status??null,plane:b.plane??null};}catch{}observations.push({origin,status:r.status,state,scope:'Unauthenticated read only; no product grant, write, inference or acceptance'});}catch(e){observations.push({origin,error:e.name,scope:'No authenticated acceptance performed'});}
}
const preflight=spawnSync(process.execPath,['scripts/release/preflight.mjs'],{cwd:root,encoding:'utf8',windowsHide:true,timeout:30000});
await writeFile(resolve(out,'release-preflight.txt'),preflight.stdout+preflight.stderr);
await writeFile(resolve(out,'external.json'),JSON.stringify({checkedAt:new Date().toISOString(),checkout:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),policy,gates,preflight:{exit:preflight.status,expected:'refused-outside-reviewed-protected-main'},observations,liveAcceptance:'not-performed-no-dedicated-authorized-registration-and-principal-evidence',humanApproval:'not-performed'},null,2));
console.log('Read-only prerequisites recorded. No publication, credential change, platform write or human approval.');
