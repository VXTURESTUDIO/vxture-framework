import {readFile,writeFile,cp,mkdir,mkdtemp,symlink,access} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'../..'),ds=process.env.DS_CANDIDATE_ROOT;
if(!ds)throw Error('Missing DS_CANDIDATE_ROOT');
const output=resolve(root,'output/base-convergence'),record=JSON.parse(await readFile(resolve(output,'stage.json'),'utf8'));
if(record.status!==0)throw Error('Candidate build must pass');
const consumer=await mkdtemp(resolve(output,'packed-'));await mkdir(resolve(consumer,'node_modules'),{recursive:true});
const packages=['design-tokens','design-ui','design-system'].map(name=>({name:'@vxture/'+name,path:resolve(ds,'packages',name)}));
for(const folder of ['framework','framework-server','ai-framework','ai-framework-server']){
 const manifest=JSON.parse(await readFile(resolve(root,'packages',folder,'package.json'),'utf8'));
 const path=resolve(record.stage,'packages',folder);await cp(resolve(root,'packages',folder,'README.md'),resolve(path,'README.md'));
 packages.push({name:manifest.name,path});
}
const hashes=[];
for(const pkg of packages){
 const filename=pkg.name.replace('@','').replace('/','-')+'.tgz',tar=resolve(consumer,filename),dest=resolve(consumer,'node_modules',pkg.name);
 const result=spawnSync(process.platform==='win32'?'pnpm.cmd':'pnpm',['pack','--json','--out',tar],{cwd:pkg.path,encoding:'utf8',shell:process.platform==='win32',timeout:60000,maxBuffer:8e6,windowsHide:true});
 if(result.status!==0)throw Error(result.stderr||result.stdout);
 await mkdir(dest,{recursive:true});const unpack=spawnSync(process.platform==='win32'?'tar.exe':'tar',['-xf',tar,'-C',dest,'--strip-components=1'],{encoding:'utf8',windowsHide:true});if(unpack.status!==0)throw Error(unpack.stderr);
 hashes.push({name:pkg.name,sha256:createHash('sha256').update(await readFile(tar)).digest('hex'),file:filename});
}
const seen=new Set(packages.map(p=>p.name));
async function link(name,from){if(seen.has(name))return;seen.add(name);const req=createRequire(resolve(from,'package.json'));let entry;try{entry=req.resolve(name+'/package.json');}catch{try{entry=req.resolve(name);}catch{return;}}
 let dir=dirname(entry);while(true){try{const p=JSON.parse(await readFile(resolve(dir,'package.json'),'utf8'));if(p.name===name){const dest=resolve(consumer,'node_modules',name);await mkdir(dirname(dest),{recursive:true});await symlink(dir,dest,'junction');return;}}catch{}const parent=dirname(dir);if(parent===dir)throw Error('No package root '+name);dir=parent;}}
for(const name of ['react','react-dom'])await link(name,root);
for(const pkg of packages){const manifest=JSON.parse(await readFile(resolve(pkg.path,'package.json'),'utf8'));for(const dep of Object.keys({...manifest.dependencies,...manifest.peerDependencies}))await link(dep,pkg.path);}
for(const dep of ['react','react-dom']){const dest=resolve(consumer,'node_modules',dep);try{await access(dest);}catch{await link(dep,root);}}
await writeFile(resolve(consumer,'package.json'),'{"type":"module","private":true}');
await writeFile(resolve(output,'packed.json'),JSON.stringify({consumer,packages:hashes,stage:record.stage},null,2));
console.log('Packed seven candidate packages:',consumer);
