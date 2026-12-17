import assert from 'node:assert/strict';
import test from 'node:test';
import { createPreferenceAdapter, parseDisplayPreferences } from '../packages/framework/dist/shell/preferences.js';
import { resolveShellToolPreset } from '../packages/framework/dist/shell/tools.js';
const defaults={mode:'system',density:'default',fontSize:'default',locale:'en-US',contentWidth:'default'};
const config={namespace:'deployment-a:customer:account-a',locales:['en-US','zh-CN','ja-JP'],defaults};
test('preference adapter supports third locale and product-selected namespace without cookies',()=>{
 const records=new Map(),storage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)};
 const a=createPreferenceAdapter({...config,storage}),b=createPreferenceAdapter({...config,namespace:'deployment-a:workforce:account-a',storage});
 a.write({...defaults,locale:'ja-JP',density:'compact'});assert.equal(a.read().locale,'ja-JP');assert.deepEqual(b.read(),defaults);assert.equal(records.size,1);
});
test('storage denial/invalid snapshots retain session preference and never enable authority',()=>{
 const a=createPreferenceAdapter({...config,storage:{getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}}});a.write({...defaults,fontSize:'large'});assert.equal(a.read().fontSize,'large');
 for(const raw of [{...defaults,token:'secret'},{...defaults,locale:'unknown'},{...defaults,fontSize:'huge'}])assert.throws(()=>parseDisplayPreferences(raw,config.locales));
});
test('one shared listener per adapter, unsubscribe/dispose prevent late preference updates',()=>{
 let active=0,callback,stops=0;const events={subscribe:fn=>{active++;callback=fn;return()=>{active--;stops++}}};
 const a=createPreferenceAdapter({...config,events}),seen=[];const off=a.subscribe(v=>seen.push(v)),off2=a.subscribe(()=>{});assert.equal(active,1);callback('other');assert.equal(seen.length,0);callback(config.namespace);assert.equal(seen.length,1);off();assert.equal(active,1);off2();assert.equal(active,0);assert.equal(stops,1);
 a.subscribe(v=>seen.push(v));a.dispose();callback(config.namespace);assert.equal(seen.length,1);assert.equal(active,0);assert.throws(()=>a.write(defaults));
});
test('App owns standard tool order and explicit custom ordering without supplying actions or authority',()=>{
 const bindings=[{key:'settings',functionKey:'open-settings'},{key:'theme',functionKey:'toggle-theme'}];
 assert.deepEqual(resolveShellToolPreset(bindings).map(b=>b.key),['theme','settings']);
 assert.deepEqual(resolveShellToolPreset(bindings,['settings','theme']).map(b=>b.key),['settings','theme']);
 assert.throws(()=>resolveShellToolPreset(bindings,['theme']));assert.throws(()=>resolveShellToolPreset([{key:'settings',functionKey:'execute arbitrary text'}]));
 assert.throws(()=>resolveShellToolPreset([...bindings,bindings[0]]));
});
