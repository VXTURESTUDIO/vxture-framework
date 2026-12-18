import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'../..'),out=resolve(root,process.env.FW_CURRENT_OUTPUT??'output/fw70'),record=JSON.parse(await readFile(resolve(out,'clean.json'),'utf8'));
assert.equal(record.installation,'passed');
const source=String.raw`
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ThemeProvider,EmptyState,ShellPanelToolbar} from '@vxture/design-system';
import {AiWorkspace,AiPanel} from '@vxturestudio/ai-framework/react';
import {createAiController} from '@vxturestudio/ai-framework/controller';
import {ProductShell} from '@vxturestudio/app-framework/shell/react';
const scope={productId:'candidate',deploymentId:'local',plane:'customer',key:'one',generation:1},controller=createAiController(scope),checks=[];
const render=element=>renderToStaticMarkup(React.createElement(ThemeProvider,null,element));
assert.match(render(React.createElement(EmptyState,{variant:'inline',icon:'squares-four',title:'Waiting',description:'Start a discussion'})),/data-variant="inline"/);checks.push('installed-ds-inline-empty');
assert.match(render(React.createElement(AiWorkspace,{controller})),/data-variant="inline"/);checks.push('installed-ai-uses-ds-empty');
assert.match(render(React.createElement(ShellPanelToolbar,{title:'Canvas',variant:'workspace'})),/data-variant="workspace"/);checks.push('installed-workspace-toolbar');
const execution={value:{confirmationMode:'ask_always',skillIds:['summarize']},modes:[{value:'ask_always',label:'Ask each',description:'Confirm actions'}],skills:[{id:'summarize',label:'Summary',description:'Summarize input'}],labels:{mode:'Mode',skills:'Skills',search:'Search skills',empty:'No skills',clear:'Clear'},onChange:()=>{}};
const panel=render(React.createElement(AiPanel,{controller,agentName:'Agent',execution,now:Date.now(),createIntent:()=>crypto.randomUUID()}));assert.match(panel,/Mode: Ask each/);assert.match(panel,/aria-label="Skills"/);checks.push('installed-execution-controls');
const props={productCode:'candidate',plane:'customer',snapshot:{schemaVersion:1,plane:'customer',status:'authenticated',scopeKey:'one',person:{displayName:'Member'},workspace:null},mode:{id:'standard',visible:{G4:true,G5:true,G6:true,G7:true},region:null,searchConflict:'none',buttons:[]},brand:{label:'Example',logoSrc:'/logo.svg',home:'/home'},scope:{plane:'customer',label:'Org',detail:'Space',title:'Scope',rows:[]},catalog:[{id:'home',label:'Home',href:'/home',plane:'customer'}],activePath:'/home',onNavigate:()=>{},onAction:()=>{},buttons:{},assistant:{staticSrc:'/agent.png',onOpen:()=>{}},account:{onSwitchUser:()=>{},onSignOut:()=>{}}};
for(const shell of ['home','focus']){const html=render(React.createElement(ProductShell,{...props,page:{id:shell,kind:shell==='home'?'home':'workspace',shell}},'Content'));assert.equal((html.match(/data-surface="ambient"/g)??[]).length,2);checks.push('installed-'+shell+'-ambient-shell-and-header');}
console.log(JSON.stringify({passed:true,checks}));
`;
assert.match(await readFile(resolve(record.directory,'node_modules/@vxture/design-system/src/styles/panel-surfaces.css'),'utf8'),/\.vx-panel-dock\[hidden\]\{display:none\}/);
await writeFile(resolve(record.directory,'current-ui.mjs'),source);
const ssr=spawnSync(process.execPath,['current-ui.mjs'],{cwd:record.directory,encoding:'utf8',windowsHide:true,timeout:60000});await writeFile(resolve(out,'packed-ui.log'),ssr.stdout+ssr.stderr);assert.equal(ssr.status,0,'Packed SSR controls');
const types=String.raw`
import {type AiExecutionControls,AiPanel} from '@vxturestudio/ai-framework/react';
import {type AiExecutionOptions} from '@vxturestudio/ai-framework/contracts';
import {type AiRuntimePorts,type Execution} from '@vxturestudio/ai-framework-server';
const options:AiExecutionOptions={confirmationMode:'ask_always',skillIds:['summary']};
// @ts-expect-error Unknown modes cannot be requested through the typed host API.
const invalid:AiExecutionOptions={confirmationMode:'silent',skillIds:[]};
declare const control:AiExecutionControls,ports:AiRuntimePorts,execution:Execution;
const mode:AiExecutionOptions|undefined=execution.submission.options;
void [options,invalid,control,mode,AiPanel,ports.authorizeOptions];
`;
await writeFile(resolve(record.directory,'current-types.ts'),types);
const typed=spawnSync(process.execPath,[resolve(record.directory,'node_modules/typescript/bin/tsc'),'--strict','--noEmit','--module','NodeNext','--moduleResolution','NodeNext','--target','ES2022','current-types.ts'],{cwd:record.directory,encoding:'utf8',windowsHide:true,timeout:90000});await writeFile(resolve(out,'packed-ui-types.log'),typed.stdout+typed.stderr);assert.equal(typed.status,0,'Packed public API strict types');
const boundaries=[];
for(const name of ['@vxturestudio/app-framework-server','@vxturestudio/ai-framework-server']){
 const result=spawnSync(process.execPath,['--conditions=browser','--input-type=module','-e',`await import(${JSON.stringify(name)})`],{cwd:record.directory,encoding:'utf8',windowsHide:true,timeout:15000});assert.notEqual(result.status,0);assert.match(result.stderr,/ERR_PACKAGE_PATH_NOT_EXPORTED/);boundaries.push({name,browserDenied:true});
}
const result={passed:true,ssr:JSON.parse(ssr.stdout.trim()),strictTypes:true,skipLibCheck:false,sourceAliases:false,boundaries,consumer:record.directory};await writeFile(resolve(out,'packed-ui.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({passed:true,ssrChecks:result.ssr.checks.length,strictTypes:true,browserBoundaries:boundaries.length}));
