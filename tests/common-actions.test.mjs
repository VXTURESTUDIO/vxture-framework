import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { COMMON_ACTIONS, resolveCommonActions, getCommonActionGroupLabels } from '@vxturestudio/app-framework/actions';
import { createCommonActionMenuItems } from '@vxturestudio/app-framework/actions/react';
test('common vocabulary supplies standard ordering without adding actions or mutating the host input',()=>{
 const input=Object.freeze([Object.freeze({action:'delete'}),Object.freeze({action:'copyLink'}),Object.freeze({action:'edit'})]);
 const out=resolveCommonActions(input,{locale:'zh-CN'});
 assert.deepEqual(out.map(x=>x.action),['edit','copyLink','delete']);
 assert.deepEqual(input.map(x=>x.action),['delete','copyLink','edit']);
 assert.ok(Object.isFrozen(out)&&out.every(Object.isFrozen));
 assert.notEqual(COMMON_ACTIONS.moveToTop.icon,COMMON_ACTIONS.pin.icon);
 assert.notEqual(COMMON_ACTIONS.copy.labels.en,COMMON_ACTIONS.duplicate.labels.en);
});
test('hosts can preserve order, replace labels and specify group order',()=>{
 const input=[{action:'copy',label:'Copy reference'},{action:'edit'}];
 assert.deepEqual(resolveCommonActions(input,{order:'provided'}).map(x=>x.label),['Copy reference','Edit']);
 assert.deepEqual(resolveCommonActions(input,{groupOrder:['share','modify']}).map(x=>x.action),['copy','edit']);
});
test('invalid, duplicate and incomplete ordering requests fail closed',()=>{
 for(const input of [[{action:'unknown'}],[{action:'edit'},{action:'edit'}],[{action:'edit',label:' '}],[{action:'edit',key:'bad/key'}]])assert.throws(()=>resolveCommonActions(input));
 assert.throws(()=>resolveCommonActions([{action:'edit'}],{groupOrder:['share']}));
 assert.throws(()=>resolveCommonActions([],{groupOrder:['share','share']}));
 assert.throws(()=>resolveCommonActions([],{locale:'unknown'}));
});
test('bindings never execute callbacks or weaken delete confirmation',()=>{
 let called=0;const confirm={verb:'Delete',target:'Fixture',consequence:'Permanent',onConfirm:()=>{called++;}};
 const result=createCommonActionMenuItems([{action:'delete',danger:true,confirm},{action:'edit',onSelect:()=>{called++;}},{action:'openNewTab',href:'/details'}]);
 assert.equal(called,0);assert.equal(result.find(x=>x.id==='delete').confirm,confirm);
 assert.equal(result.find(x=>x.id==='openNewTab').target,'_blank');
 assert.throws(()=>createCommonActionMenuItems([{action:'delete'}]));
 assert.throws(()=>createCommonActionMenuItems([{action:'openNewTab',onSelect:()=>{}}]));
});

test('optional group headings come from the same vocabulary and remain immutable',()=>{
 assert.equal(getCommonActionGroupLabels().access,'Access');
 assert.ok(Object.isFrozen(getCommonActionGroupLabels('zh-CN')));
 assert.throws(()=>getCommonActionGroupLabels('unknown'));
});

test('the packed pure vocabulary loads with React and DS explicitly blocked',()=>{
 const entry=import.meta.resolve('@vxturestudio/app-framework/actions');
 const script="import {registerHooks} from 'node:module'; registerHooks({resolve(s,c,next){if(/^(react(?:-dom)?|@vxture\\/design-)/.test(s))throw Error('UI dependency in pure actions');return next(s,c);}}); const m=await import(process.argv[1]);if(m.resolveCommonActions([{action:'edit'}]).length!==1)throw Error('Invalid pure result');";
 const result=spawnSync(process.execPath,['--input-type=module','-e',script,entry],{encoding:'utf8',timeout:10000,windowsHide:true});
 assert.equal(result.status,0,result.stderr);
});
