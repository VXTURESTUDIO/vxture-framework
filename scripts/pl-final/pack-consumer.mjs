import {readFile,writeFile,mkdir,mkdtemp,cp} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'../..'),out=resolve(root,process.env.FW_ACCEPTANCE_OUTPUT??'output/pl-final/d','consumer');await mkdir(out,{recursive:true});
const framework=JSON.parse(await readFile(resolve(root,'output/base-convergence/stage.json'),'utf8')),design=JSON.parse(await readFile(resolve(root,process.env.FW_ACCEPTANCE_OUTPUT??'output/pl-final/d','engineering/design-stage.json'),'utf8'));
if(framework.status!==0||design.status!==0)throw Error('Successful isolated builds required');
const directory=await mkdtemp(resolve(out,'clean-')),tarballs=resolve(directory,'tarballs');await mkdir(tarballs);
const dsVersion=JSON.parse(await readFile(resolve(design.stage,'packages/design-system/package.json'),'utf8')).version;
const transformations=[],packages=[];
for(const [base,names] of [[design.stage,['design-tokens','design-ui','design-system']],[framework.stage,['framework','framework-server','ai-framework','ai-framework-server']]]){
 for(const name of names){
  const folder=resolve(base,'packages',name),file=resolve(folder,'package.json'),manifest=JSON.parse(await readFile(file,'utf8'));
  if(base===framework.stage){
   await cp(resolve(root,'packages',name,'README.md'),resolve(folder,'README.md'));
   if(manifest.peerDependencies?.['@vxture/design-system']&&manifest.peerDependencies['@vxture/design-system']!==dsVersion){
    transformations.push({package:manifest.name,field:'peerDependencies.@vxture/design-system',before:manifest.peerDependencies['@vxture/design-system'],after:dsVersion,scope:'Isolated unpublished candidate only; source manifest unchanged'});
    manifest.peerDependencies['@vxture/design-system']=dsVersion;await writeFile(file,JSON.stringify(manifest,null,2));
   }
  }
  const tar=resolve(tarballs,manifest.name.replace('@','').replace('/','-')+'.tgz');
  const result=spawnSync(process.platform==='win32'?'pnpm.cmd':'pnpm',['pack','--out',tar],{cwd:folder,encoding:'utf8',shell:process.platform==='win32',windowsHide:true,timeout:60000,maxBuffer:4e6});
  await writeFile(resolve(out,name+'-pack.txt'),(result.stdout??'')+(result.stderr??''));if(result.status!==0)throw Error('Pack failed: '+name);
  packages.push({name:manifest.name,version:manifest.version,file:tar,sha256:createHash('sha256').update(await readFile(tar)).digest('hex')});
 }
}
await writeFile(resolve(directory,'package.json'),JSON.stringify({name:'fw-d-clean-consumer',private:true,type:'module',dependencies:Object.fromEntries([...packages.map(p=>[p.name,'file:./tarballs/'+p.file.split(/[\\/]/).at(-1)]),['react','19.2.7'],['react-dom','19.2.7'],['@phosphor-icons/react','2.1.10'],['tailwindcss','4.3.3'],['tailwindcss-animate','1.0.7']])},null,2));
await writeFile(resolve(out,'packed.json'),JSON.stringify({directory,packages,transformations,framework:framework.stage,design:design.stage,installation:'pending'},null,2));
const install=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['install','--ignore-scripts','--no-audit','--no-fund'],{cwd:directory,encoding:'utf8',shell:process.platform==='win32',windowsHide:true,timeout:240000,maxBuffer:8e6});
await writeFile(resolve(out,'install.txt'),(install.stdout??'')+(install.stderr??''));
await writeFile(resolve(out,'packed.json'),JSON.stringify({directory,packages,transformations,framework:framework.stage,design:design.stage,installation:install.status===0?'passed':'failed'},null,2));
console.log('Clean seven-tarball consumer:',directory,'install:',install.status);if(install.status!==0)console.log((install.stdout??'')+(install.stderr??''));process.exitCode=install.status??1;
