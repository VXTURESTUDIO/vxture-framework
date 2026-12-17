import {cp,mkdir,mkdtemp,readdir,symlink,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'../..'),source=process.env.DS_CANDIDATE_ROOT;
if(!source)throw Error('DS_CANDIDATE_ROOT must name the existing source checkout');
const output=resolve(root,process.env.DESIGN_STAGE_OUTPUT??'output/home-restoration/engineering');await mkdir(output,{recursive:true});
const stage=await mkdtemp(resolve(output,'design-'));
await cp(source,stage,{recursive:true,filter:path=>!/[\\/](node_modules|dist|\.git|\.next|output)([\\/]|$)/.test(path)&&!path.endsWith('.tsbuildinfo')});
await symlink(resolve(source,'node_modules'),resolve(stage,'node_modules'),'junction');
for(const name of ['design-tokens','design-ui','design-system']){
 const modules=resolve(stage,'packages',name,'node_modules');await mkdir(modules,{recursive:true});
 for(const item of await readdir(resolve(source,'packages',name,'node_modules'),{withFileTypes:true})){
  if(item.name==='.bin'){await symlink(resolve(source,'packages',name,'node_modules','.bin'),resolve(modules,'.bin'),'junction');continue;}
  if(item.name.startsWith('@')){
   const scope=resolve(modules,item.name);await mkdir(scope,{recursive:true});
   for(const child of await readdir(resolve(source,'packages',name,'node_modules',item.name))){
    const target=item.name==='@vxture'&&['design-tokens','design-ui','design-system'].includes(child)?resolve(stage,'packages',child):resolve(source,'packages',name,'node_modules',item.name,child);
    await symlink(target,resolve(scope,child),'junction');
   }
  }else await symlink(resolve(source,'packages',name,'node_modules',item.name),resolve(modules,item.name),'junction');
 }
}
let status=0;
for(const name of ['design-tokens','design-ui','design-system']){
 const run=spawnSync(process.platform==='win32'?'pnpm.cmd':'pnpm',['run','build'],{cwd:resolve(stage,'packages',name),encoding:'utf8',shell:process.platform==='win32',windowsHide:true,maxBuffer:8e6,env:{...process.env,NODE_OPTIONS:'--max-old-space-size=1536'}});
 await writeFile(resolve(output,name+'-build.txt'),(run.stdout??'')+(run.stderr??''));
 if(run.status!==0){status=run.status??1;console.log((run.stdout??'')+(run.stderr??''));break;}
}
await writeFile(resolve(output,'design-stage.json'),JSON.stringify({source,stage,status},null,2));
console.log('Isolated DS build:',stage,'status:',status);process.exitCode=status;
