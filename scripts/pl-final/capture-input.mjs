import {readdir,readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'output/pl-final/d/final');await mkdir(out,{recursive:true});
const hash=value=>createHash('sha256').update(value).digest('hex');
async function sources(base,packages){
 const files=[];
 async function walk(path){for(const item of await readdir(path,{withFileTypes:true})){if(['node_modules','dist','.next','output'].includes(item.name))continue;const file=resolve(path,item.name);if(item.isDirectory())await walk(file);else if(/\.(tsx?|css)$/.test(item.name)&&!item.name.endsWith('.d.ts'))files.push({path:relative(base,file).replaceAll('\\','/'),sha256:hash((await readFile(file,'utf8')).replaceAll('\r\n','\n'))});}}
 if(packages)for(const name of packages)await walk(resolve(base,'packages',name));else await walk(resolve(base,'packages'));
 return files.sort((a,b)=>a.path.localeCompare(b.path,'en'));
}
async function executionInputs(){
 const files=[];
 const digest=async file=>{const bytes=await readFile(file);return hash(bytes.includes(0)?bytes:bytes.toString('utf8').replaceAll('\r\n','\n'));};
 async function walk(path){for(const item of await readdir(path,{withFileTypes:true})){if(['node_modules','dist','.next','output'].includes(item.name))continue;const file=resolve(path,item.name);if(item.isDirectory())await walk(file);else if(!item.name.endsWith('.tsbuildinfo'))files.push({path:relative(root,file).replaceAll('\\','/'),sha256:await digest(file)});}}
 for(const name of ['scripts/pl-final','tests','examples/vxtpl-integration'])await walk(resolve(root,name));
 for(const name of ['package.json','pnpm-lock.yaml','tsconfig.base.json','.github/workflows/pl-final-validation.yml'])files.push({path:name,sha256:await digest(resolve(root,name))});
 return files.sort((a,b)=>a.path.localeCompare(b.path,'en'));
}
const stage=JSON.parse(await readFile(resolve(root,'output/base-convergence/stage.json'),'utf8'));
if(stage.status!==0)throw Error('Successful final staged build required');
const framework=await sources(root),built=await sources(stage.stage);
if(JSON.stringify(framework)!==JSON.stringify(built))throw Error('Built Framework source differs from final current source');
const design=JSON.parse(await readFile(resolve(root,'output/pl-final/d/engineering/design-stage.json'),'utf8'));
if(design.status!==0)throw Error('Successful final DS build required');
const declaredDs=JSON.parse(await readFile(resolve(root,'scripts/pl-final/ds-pin.json'),'utf8'));
const designCheckout=execFileSync('git',['rev-parse','HEAD'],{cwd:design.source,encoding:'utf8'}).trim();
if(designCheckout!==declaredDs.commit)throw Error('Built DS checkout differs from the pinned source');
const designPackages=['design-tokens','design-ui','design-system'];
const ds=await sources(design.source,designPackages),builtDs=await sources(design.stage,designPackages);
if(JSON.stringify(ds)!==JSON.stringify(builtDs))throw Error('Built DS source differs from the pinned checkout');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const inputs=await executionInputs();
const record={checkedAt:new Date().toISOString(),checkout:git('rev-parse','HEAD'),declaredDs,designCheckout,frameworkDigest:hash(JSON.stringify(framework)),designDigest:hash(JSON.stringify(ds)),executionDigest:hash(JSON.stringify(inputs)),framework,design:ds,executionInputs:inputs,scope:'Normalized source inputs of built isolated candidates; not release or live acceptance'};
await writeFile(resolve(out,'input.json'),JSON.stringify(record,null,2));console.log('Final isolated build inputs verified:',record.frameworkDigest);
