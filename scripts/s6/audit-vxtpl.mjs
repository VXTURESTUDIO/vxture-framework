// Historical replay. Use the captured Vxtpl candidate tree for this report.
// Current product adapter validation lives in scripts/release/validate-rc.mjs.
import {build} from 'esbuild';
import {cp, readFile, writeFile, mkdir, readdir} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'../..'),product=process.env.VXTPL_CANDIDATE_ROOT;
if(!product)throw Error('Explicit actual vxtpl checkout required');
const out=resolve(root,'output/s6-acceptance/vxtpl');await mkdir(out,{recursive:true});
const packed=JSON.parse(await readFile(resolve(root,'output/s6-acceptance/consumer/packed.json'),'utf8'));
if(packed.installation!=='passed')throw Error('Clean packed installation required');
const consumer=packed.directory,copy=resolve(consumer,'vxtpl-candidate');
await cp(resolve(product,'scripts/framework-candidate'),copy,{recursive:true});
const sourceFiles=[];
for(const name of ['planes.ts','ai-binding.ts','ai-store.ts'])sourceFiles.push({path:'scripts/framework-candidate/'+name,sha256:createHash('sha256').update(await readFile(resolve(product,'scripts/framework-candidate',name))).digest('hex')});
const config={compilerOptions:{target:'ES2022',module:'NodeNext',moduleResolution:'NodeNext',strict:true,noEmit:true,skipLibCheck:false,types:['node'],typeRoots:[resolve(root,'node_modules/@types')]},include:['./*.ts']};
await writeFile(resolve(copy,'tsconfig.json'),JSON.stringify(config,null,2));
const type=spawnSync(process.execPath,[resolve(root,'node_modules/typescript/bin/tsc'),'--noEmit','-p',resolve(copy,'tsconfig.json')],{cwd:consumer,encoding:'utf8',windowsHide:true,timeout:90000});
await writeFile(resolve(out,'types.txt'),type.stdout+type.stderr);
await build({entryPoints:sourceFiles.map(f=>resolve(copy,f.path.split('/').at(-1))),outdir:resolve(copy,'compiled'),bundle:false,format:'esm',platform:'node',target:'node24'});
const inventory=[];
for(const directory of ['portals/app/app/auth','portals/app/app/entitlement','portals/app/app/framework','portals/app/app/platform-demo','portals/app/app/api','portals/app/app/(product)']){
 const walk=async dir=>{let entries;try{entries=await readdir(dir,{withFileTypes:true});}catch(e){if(e.code==='ENOENT')return;throw e;}
  for(const entry of entries){const file=resolve(dir,entry.name);if(entry.isDirectory())await walk(file);else if(/\.(tsx?|css)$/.test(entry.name)){
   const text=await readFile(file,'utf8');inventory.push({path:relative(product,file).replaceAll('\\','/'),sha256:createHash('sha256').update(text).digest('hex'),frameworkImports:[...new Set(text.match(/@vxturestudio\/[a-z-]+(?:\/[a-z/-]+)?/g)??[])],legacyReferences:[...new Set(text.match(/(?:product-chrome|product-framework|auth\/|entitlement\/|platform-demo\/)/g)??[])]});
  }}};
 await walk(resolve(product,directory));
}
const app=JSON.parse(await readFile(resolve(product,'portals/app/package.json'),'utf8'));
const envFiles=(await readdir(product)).filter(name=>/^\.env(?:\.|$)/.test(name)&&!name.includes('example'));
const git=(...args)=>execFileSync('git',args,{cwd:product,encoding:'utf8'}).trim();
await writeFile(resolve(out,'adoption.json'),JSON.stringify({checkedAt:new Date().toISOString(),checkout:product,head:git('rev-parse','HEAD'),dirty:git('status','--porcelain'),sourceFiles,installedCandidate:packed.packages,typecheckExit:type.status,manifest:{framework:Object.fromEntries(Object.entries(app.dependencies).filter(([name])=>name.startsWith('@vxturestudio/'))),designSystem:app.dependencies['@vxture/design-system']},environmentFiles:envFiles,inventory,mountedFrameworkFiles:inventory.filter(f=>f.frameworkImports.length),adoption:'not-mounted-unpublished-packages-and-product-migration-pending',scope:'Actual product adapters copied byte-for-byte and checked against seven installed tarballs; no source aliases, product dependency/DDL/deployment changes'},null,2));
console.log('Actual vxtpl candidate typecheck exit:',type.status,'; active code and dependency inventory recorded.');
process.exitCode=type.status??1;
