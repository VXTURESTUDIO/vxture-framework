import assert from 'node:assert/strict';
import { test } from 'node:test';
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
