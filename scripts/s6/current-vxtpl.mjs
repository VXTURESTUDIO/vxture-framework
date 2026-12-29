// Historical replay. Use the captured Vxtpl candidate tree for this report.
// Current product adapter validation lives in scripts/release/validate-rc.mjs.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,cp,readdir} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {bindingCases} from '../../tests/helpers/vxtpl-options-cases.mjs';
const root=resolve(import.meta.dirname,'../..'),product=process.env.VXTPL_CANDIDATE_ROOT,out=resolve(root,process.env.FW_CURRENT_OUTPUT??'output/fw70');
assert.ok(product,'Explicit product checkout required');
const record=JSON.parse(await readFile(resolve(out,'clean.json'),'utf8'));assert.equal(record.installation,'passed');
const directory=resolve(record.directory,'vxtpl-candidate');await mkdir(directory,{recursive:true});
const files=['planes.ts','ai-binding.ts','ai-store.ts'],inputs=[];
for(const file of files){const bytes=await readFile(resolve(product,'scripts/framework-candidate',file));inputs.push({file:'scripts/framework-candidate/'+file,sha256:createHash('sha256').update(bytes).digest('hex')});await cp(resolve(product,'scripts/framework-candidate',file),resolve(directory,file));}
await writeFile(resolve(directory,'tsconfig.json'),JSON.stringify({compilerOptions:{target:'ES2022',module:'NodeNext',moduleResolution:'NodeNext',strict:true,noEmit:true,skipLibCheck:false,types:['node']},include:['./*.ts']},null,2));
const type=spawnSync(process.execPath,[resolve(record.directory,'node_modules/typescript/bin/tsc'),'--noEmit','-p',resolve(directory,'tsconfig.json')],{cwd:record.directory,encoding:'utf8',windowsHide:true,timeout:90000});await writeFile(resolve(out,'vxtpl-types.log'),type.stdout+type.stderr);assert.equal(type.status,0,'Actual product adapter types');
await build({entryPoints:files.map(f=>resolve(directory,f)),outdir:resolve(directory,'compiled'),bundle:false,format:'esm',platform:'node',target:'node24'});
const {createVxtplAiBinding}=await import(pathToFileURL(resolve(directory,'compiled/ai-binding.js')));
const checks=[];for(const [name,check]of bindingCases){await check(createVxtplAiBinding);checks.push({name,passed:true});}
const manifest=JSON.parse(await readFile(resolve(product,'portals/app/package.json'),'utf8'));
const inventory=[];
async function walk(directory){let entries;try{entries=await readdir(directory,{withFileTypes:true});}catch(error){if(error.code==='ENOENT')return;throw error;}for(const entry of entries){const file=resolve(directory,entry.name);if(entry.isDirectory())await walk(file);else if(/\.(tsx?|css)$/.test(entry.name)){const bytes=await readFile(file),text=bytes.toString('utf8');inventory.push({path:relative(product,file).replaceAll('\\','/'),sha256:createHash('sha256').update(bytes).digest('hex'),frameworkImports:[...new Set(text.match(/@vxturestudio\/[a-z-]+(?:\/[a-z/-]+)?/g)??[])]});}}}
for(const directory of ['portals/app/app/auth','portals/app/app/entitlement','portals/app/app/framework','portals/app/app/platform-demo','portals/app/app/api','portals/app/app/(product)'])await walk(resolve(product,directory));
const imported=inventory.filter(item=>item.frameworkImports.length),rootManifest=JSON.parse(await readFile(resolve(product,'package.json'),'utf8'));
const result={passed:true,product,head:execFileSync('git',['rev-parse','HEAD'],{cwd:product,encoding:'utf8'}).trim(),inputs,typecheck:{exit:type.status,skipLibCheck:false,sourceAliases:false},checks,manifest:{frameworkDependencies:Object.fromEntries(Object.entries(manifest.dependencies).filter(([name])=>name.startsWith('@vxturestudio/'))),designSystem:manifest.dependencies['@vxture/design-system'],nodeEngine:rootManifest.engines?.node},inventory,mountedFrameworkFiles:imported,candidateOnly:true,liveSso:false,mountedRoutes:imported.length>0,realModelOrSkills:false,consumer:record.directory};
await writeFile(resolve(out,'vxtpl.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({passed:true,checks:checks.length,typecheck:type.status,candidateOnly:true}));
