import assert from 'node:assert/strict';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {randomUUID} from 'node:crypto';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {resolve} from 'node:path';
import {root,digest,inputDigest,buildDigest} from '../pf01/helpers.mjs';import {createVxtplAiStore} from '../../output/af06/compiled/ai-store.js';
const execute=promisify(execFile),name='af06-pg-'+randomUUID(),out=resolve(root,'output/af06');await mkdir(out,{recursive:true});
const docker=async(...args)=>(await execute('docker',args,{encoding:'utf8',windowsHide:true,timeout:60000,maxBuffer:2**20})).stdout.trim();let started=false;
const cases=[];try{
 const image=process.env.AF06_POSTGRES_IMAGE??'postgres:17-alpine';
 await docker('run','--detach','--name',name,'--network','none','--tmpfs','/var/lib/postgresql/data:rw','--tmpfs','/var/run/postgresql:rw','--env','POSTGRES_PASSWORD=fixture-only',image);started=true;
 // The image's bootstrap database accepts socket connections before it restarts.
 // The final server must be listening on TCP before the fixture applies its DDL.
 let ready=false;for(let i=0;i<60;i++){try{await docker('exec',name,'pg_isready','-h','127.0.0.1','-U','postgres');ready=true;break;}catch{await new Promise(r=>setTimeout(r,200));}}assert.ok(ready,'The final PostgreSQL server did not become ready');
 const sql=async(statement,user='postgres')=>docker('exec',name,'psql','-U',user,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',statement);
 await sql('CREATE ROLE vxtpl_svc LOGIN;');await sql(await readFile(resolve(root,'examples/vxtpl-integration/sql/ai-state.sql'),'utf8'));
 const query=async(statement,parameters)=>{let bound=statement;for(let i=parameters.length;i>=1;i--){const v=parameters[i-1];const literal=typeof v==='number'?String(v):"'"+String(v).replaceAll("'","''")+"'";bound=bound.replaceAll('$'+i,literal);}const result=await sql('WITH q AS ('+bound+') SELECT COALESCE(json_agg(q),\'[]\') FROM q;','vxtpl_svc');return {rows:JSON.parse(result)};};
 const first=createVxtplAiStore({query}),second=createVxtplAiStore({query}),key='ai:'+'a'.repeat(64);
 assert.equal(await first.load(key),null);assert.equal(await first.compareExchange(key,0,'{"private":"one"}'),true);assert.equal(await second.compareExchange(key,0,'other'),false);cases.push('postgres-insert-dedup');
 const results=await Promise.all([first.compareExchange(key,1,'two'),second.compareExchange(key,1,'three')]);assert.equal(results.filter(Boolean).length,1);assert.equal((await second.load(key)).version,2);cases.push('postgres-concurrent-cas');
 const reopened=createVxtplAiStore({query});assert.equal((await reopened.load(key)).version,2);assert.equal(await reopened.compareExchange(key,1,'stale'),false);cases.push('postgres-reopen-no-resurrection');
 await assert.rejects(sql('DROP TABLE vxtpl_ai.scope_state;','vxtpl_svc'));await assert.rejects(sql('DELETE FROM vxtpl_ai.scope_state;','vxtpl_svc'));cases.push('service-role-no-ddl-no-delete');
 const other='ai:'+'b'.repeat(64);assert.equal(await first.load(other),null);await assert.rejects(first.compareExchange('wrong',0,'data'));cases.push('key-isolation-validation');
 const identity=await docker('image','inspect',image,'--format','{{.Id}}');
 await writeFile(resolve(out,'postgres.json'),JSON.stringify({schemaVersion:1,passed:true,checkedAt:new Date().toISOString(),inputDigest:await inputDigest(),buildDigest:await buildDigest(),cases,image,imageId:identity,ddlSha256:digest(await readFile(resolve(root,'examples/vxtpl-integration/sql/ai-state.sql'))),scope:'Actual isolated PostgreSQL product CAS candidate; no production migration'},null,2)+'\n');console.log('AF06 PostgreSQL product CAS and restricted role passed:',cases.length);
}finally{if(started)await docker('rm','--force',name);}
