import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
import {governanceSampleModule} from './helpers/governance-sample.mjs';
const url=async path=>{const source=await readFile(new URL('../tools/dev-showcase/src/'+path,import.meta.url),'utf8');const {code}=await transform(source,{loader:'ts',format:'esm',target:'node24'});return 'data:text/javascript;base64,'+Buffer.from(code).toString('base64');};
test('work fixture BFF: isolated sessions/workspaces, CAS, idempotency, actual output and original receipt recovery',async()=>{
  const model=await url('work-model.ts'),source=(await readFile(new URL('../tools/dev-showcase/src/work-server.ts',import.meta.url),'utf8')).replace('"./work-model"',JSON.stringify(model)).replace('"./governance-server"',JSON.stringify(await governanceSampleModule()));
  const {code}=await transform(source,{loader:'ts',format:'esm',target:'node24'}),{showcaseWork}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  const previous=process.env.NODE_ENV,clock=Date.now;
  let cookie='';
  const call=(operation,{body,workspace='organization-default',scenario='normal',host='127.0.0.1:4117',origin='http://127.0.0.1:4117',cookies=cookie,...params}={})=>showcaseWork(new Request('http://localhost:4117/api/dev/work?'+new URLSearchParams({operation,workspace,scenario,...params}),{method:body===undefined?'GET':'POST',headers:{host,origin,cookie:cookies,'content-type':'application/json','sec-fetch-site':'same-origin'},...(body===undefined?{}:{body:JSON.stringify(body)})}));
  const read=async(id='plan',extra={})=>(await(await call('read',{record:id,...extra})).json());
  const request=(kind,revision,requestId)=>({kind,revision,requestId,id:'plan'});
  try{
    process.env.NODE_ENV='development';assert.equal((await call('list')).status,401);
    const boot=await call('bootstrap');cookie=boot.headers.get('set-cookie').split(';')[0];const context=(await boot.json()).context;assert.equal(context.plane,'customer');assert.match(boot.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
    const list=await(await call('list')).json();assert.equal(list.items.length,3);assert.equal(list.total,6);assert.equal((await(await call('list',{page:'9999'})).json()).page,2);assert.equal((await(await call('list',{scenario:'empty'})).json()).total,0);
    const original=await read();const draft={title:'Updated plan',description:original.description,actions:'A\nB\nC'};
    const body={request:request('save','1','save-one'),draft};const save=await call('command',{body});assert.equal(save.status,200);assert.equal((await save.json()).revision,'2');assert.equal((await read()).title,'Updated plan');
    assert.equal((await(await call('command',{body})).json()).revision,'2');assert.equal((await read()).revision,'2');assert.equal((await call('command',{body:{...body,draft:{...draft,title:'Other'}}})).status,409);
    assert.equal((await call('command',{body:{...body,request:request('save','1','save-stale')}})).status,412);
    const lost={request:request('save','2','save-lost'),draft:{...draft,title:'Committed despite lost response'}};assert.equal((await call('command',{body:lost,scenario:'unknown'})).status,503);assert.equal((await read()).revision,'3');assert.equal((await(await call('receipt',{record:'plan',request:'save-lost'})).json()).status,'succeeded');
    assert.equal((await call('command',{body:{request:request('execute','3','run-one')},scenario:'unknown'})).status,503);assert.equal((await read()).status,'running');
    assert.equal((await call('command',{body:{request:request('execute','3','run-two')}})).status,409);
    Date.now=()=>clock()+2000;const receipt=await(await call('receipt',{record:'plan',request:'run-one'})).json();assert.equal(receipt.status,'succeeded');assert.deepEqual(receipt.output.actions,['A','B','C']);assert.equal(receipt.revision,'4');assert.equal((await read()).status,'completed');Date.now=clock;
    const personal=(await(await call('bootstrap',{workspace:'personal-default'})).json()).context;assert.notEqual(personal.scopeKey,context.scopeKey);assert.equal((await read('plan',{workspace:'personal-default'})).revision,'1');assert.equal(await(await call('receipt',{workspace:'personal-default',record:'plan',request:'run-one'})).json(),null);
    const second=await call('bootstrap',{cookies:''}),otherCookie=second.headers.get('set-cookie').split(';')[0];assert.equal((await read('plan',{cookies:otherCookie})).revision,'1');
    assert.equal((await call('command',{body:{request:request('execute','4','run-fail')},scenario:'failed'})).status,200);Date.now=()=>clock()+2000;assert.equal((await(await call('receipt',{record:'plan',request:'run-fail'})).json()).status,'failed');Date.now=clock;
    assert.equal((await call('command',{body,origin:'https://foreign.example'})).status,403);assert.equal((await call('bootstrap',{host:'foreign.example'})).status,404);assert.equal((await call('read',{record:'plan',scenario:'denied'})).status,403);assert.equal((await call('read',{record:'plan',scenario:'unavailable'})).status,503);assert.equal((await call('read',{record:'absent'})).status,404);
    for(const bad of [{request:{...request('execute','5','bad'),id:undefined}},{request:{...request('execute','5','bad'),requestId:undefined}},{request:{...request('execute','5','bad'),extra:'ignored'}},{request:request('execute','5','bad'),extra:'ignored'}])assert.equal((await call('command',{body:bad})).status,400);
    process.env.NODE_ENV='production';assert.equal((await call('bootstrap')).status,404);assert.equal((await call('command',{body})).status,404);
  }finally{Date.now=clock;if(previous===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previous;}
});

test('published workspace configuration is consumed by execution, with stable historical policy and independent workspace limits',async()=>{
 const {showcaseGovernance}=await import(await governanceSampleModule()),model=await url('work-model.ts'),source=(await readFile(new URL('../tools/dev-showcase/src/work-server.ts',import.meta.url),'utf8')).replace('"./work-model"',JSON.stringify(model)).replace('"./governance-server"',JSON.stringify(await governanceSampleModule()));const {code}=await transform(source,{loader:'ts',format:'esm',target:'node24'}),{showcaseWork}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));const previous=process.env.NODE_ENV,clock=Date.now;let cookie='';
 const request=(path,operation,body,workspace='organization-default')=>new Request('http://localhost:4117/api/dev/'+path+'?'+new URLSearchParams({operation,workspace}),{method:body===undefined?'GET':'POST',headers:{host:'127.0.0.1:4117',origin:'http://127.0.0.1:4117',cookie,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});const governance=async(op,body)=>showcaseGovernance(request('governance',op,body),'customer');const work=async(op,body,workspace)=>showcaseWork(request('work',op,body,workspace));
 try{process.env.NODE_ENV='development';let boot=await governance('bootstrap');cookie=boot.headers.get('set-cookie').split(';')[0];boot=await work('bootstrap');cookie+='; '+boot.headers.get('set-cookie').split(';')[0];
 const publish=async(limit)=>{const doc=await(await governance('configuration')).json(),command={target:{level:'workspace',scope:doc.scope},expectedRevision:doc.revision,requestId:crypto.randomUUID(),values:{'work.parallelLimit':limit},note:'Apply business concurrency limit'},preview=await(await governance('preview',{command})).json();assert.equal((await governance('apply',{command,token:preview.token})).status,200);};await publish(1);
 const execute=(id,requestId,workspace)=>work('command',{request:{id,revision:'1',requestId,kind:'execute'}},workspace);assert.equal((await execute('plan','policy-run-one')).status,200);assert.equal((await execute('review','policy-run-block')).status,409);
 await publish(2);assert.equal((await execute('review','policy-run-two')).status,200);Date.now=()=>clock()+2000;let receipt=await showcaseWork(new Request('http://localhost:4117/api/dev/work?operation=receipt&record=plan&request=policy-run-one',{headers:{host:'127.0.0.1:4117',cookie}}));const first=await receipt.json();assert.equal(first.output.policy.parallelLimit,1);assert.equal(first.output.policy.workspaceRevision,1);assert.equal(first.output.policy.reviewRequired,true);assert.equal(first.output.policy.productRevision,1);
 await work('bootstrap',undefined,'personal-default');assert.equal((await execute('plan','policy-personal','personal-default')).status,200);assert.equal((await execute('review','policy-personal-two','personal-default')).status,200);
 }finally{Date.now=clock;if(previous===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previous;}
});
