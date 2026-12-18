import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,cp,lstat,realpath} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {collect} from './evidence.mjs';
const root=resolve(import.meta.dirname,'../..'),out=resolve(root,process.env.FW_CURRENT_OUTPUT??'output/fw70');
await mkdir(out,{recursive:true});
const packed=JSON.parse(await readFile(resolve(root,'output/base-convergence/packed.json'),'utf8'));
assert.equal(packed.packages.length,7);
const runtime=files=>files.filter(item=>/\.(?:tsx?|css|svg)$/.test(item.path));
const sourceInputs=runtime(await collect(root,['packages']));
assert.deepEqual(sourceInputs,runtime(await collect(packed.stage,['packages'])),'Packed source stage is stale; run current candidate build/tests first');
const directory=await mkdtemp(resolve(out,'clean-')),tarballs=resolve(directory,'tarballs');await mkdir(tarballs);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex'),packages=[],transformations=[];
const run=(file,args,cwd,timeout=60000)=>spawnSync(file,args,{cwd,encoding:'utf8',shell:process.platform==='win32'&&file.endsWith('.cmd'),windowsHide:true,timeout,maxBuffer:8e6});
const ds=JSON.parse(await readFile(resolve(packed.consumer,'node_modules/@vxture/design-system/package.json'),'utf8'));
for(const item of packed.packages){
 const original=resolve(packed.consumer,item.file),bytes=await readFile(original);assert.equal(hash(bytes),item.sha256,'Packed source changed: '+item.name);
 const file=resolve(tarballs,item.file);
 if(item.name.startsWith('@vxturestudio/')){
  const staging=resolve(directory,'candidate-manifests',item.name.slice(1));await mkdir(staging,{recursive:true});
  const source=resolve(packed.consumer,'node_modules',item.name),manifest=JSON.parse(await readFile(resolve(source,'package.json'),'utf8'));
  for(const folder of ['dist',...manifest.files.filter(f=>f==='styles')])await cp(resolve(source,folder),resolve(staging,folder),{recursive:true});
  await cp(resolve(source,'README.md'),resolve(staging,'README.md'));
  if(manifest.peerDependencies?.['@vxture/design-system']&&manifest.peerDependencies['@vxture/design-system']!==ds.version){transformations.push({package:item.name,field:'peerDependencies.@vxture/design-system',before:manifest.peerDependencies['@vxture/design-system'],after:ds.version,scope:'Isolated candidate only; source manifest unchanged'});manifest.peerDependencies['@vxture/design-system']=ds.version;}
  await writeFile(resolve(staging,'package.json'),JSON.stringify(manifest,null,2));
  const result=run(process.platform==='win32'?'pnpm.cmd':'pnpm',['pack','--out',file],staging);await writeFile(resolve(out,item.file+'.pack.log'),result.stdout+result.stderr);assert.equal(result.status,0,'Pack '+item.name);
 }else await cp(original,file);
 packages.push({...item,file,sha256:hash(await readFile(file)),inputSha256:item.sha256});
}
const source=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
const peers=['react','react-dom','@phosphor-icons/react','tailwindcss','tailwindcss-animate','typescript','@types/react','@types/react-dom','@types/node'];
await writeFile(resolve(directory,'package.json'),JSON.stringify({name:'fw-current-clean-candidate',private:true,type:'module',dependencies:Object.fromEntries([...packages.map(item=>[item.name,'file:./tarballs/'+basename(item.file)]),...peers.map(name=>[name,source.devDependencies[name]])])},null,2));
await writeFile(resolve(directory,'.npmrc'),'registry=https://registry.npmjs.org/\n');
const result=run(process.platform==='win32'?'npm.cmd':'npm',['install','--ignore-scripts','--no-audit','--no-fund'],directory,240000);await writeFile(resolve(out,'install.log'),result.stdout+result.stderr);
const record={directory,packages,transformations,installation:result.status===0?'passed':'failed',sourceConsumer:packed.consumer,sourceInputs,publishable:false,scope:'Isolated unpublished local candidates only; no source manifest, product dependency, production route or registry writes'};
await writeFile(resolve(out,'clean.json'),JSON.stringify(record,null,2)+'\n');assert.equal(result.status,0,'Clean install; inspect install.log');
for(const name of [...packages.map(p=>p.name),...peers]){const path=resolve(directory,'node_modules',name);assert.equal((await lstat(path)).isSymbolicLink(),false,'Workspace link: '+name);assert.ok((await realpath(path)).startsWith(directory),'Package escaped: '+name);}
console.log(JSON.stringify({passed:true,directory,packages:packages.length,transformations,workspaceLinks:false}));
