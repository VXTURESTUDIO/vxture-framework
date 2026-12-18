import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
import {bindingCases} from './helpers/vxtpl-options-cases.mjs';
const source=(await readFile('examples/vxtpl-integration/src/ai-binding.ts','utf8')).replaceAll("'@vxturestudio/ai-framework/contracts'",JSON.stringify(import.meta.resolve('@vxturestudio/ai-framework/contracts'))).replaceAll("'@vxturestudio/ai-framework-server'",JSON.stringify(import.meta.resolve('@vxturestudio/ai-framework-server')));
const {code}=await transform(source,{loader:'ts',format:'esm',target:'node24'});
const {createVxtplAiBinding}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
for(const [name,check] of bindingCases)test('vxtpl candidate: '+name,()=>check(createVxtplAiBinding));
