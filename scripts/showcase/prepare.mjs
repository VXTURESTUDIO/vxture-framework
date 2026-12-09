import {mkdir,cp,readFile,writeFile,symlink,lstat,unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,basename} from 'node:path';
import {build} from 'esbuild';
export const root=fileURLToPath(new URL('../../',import.meta.url));
const candidate=process.env.DS_CANDIDATE_ROOT;
const source=resolve(root,'examples/developer-site');
const candidateRecord=candidate?JSON.parse(await readFile(resolve(root,'output/base-convergence/packed.json'),'utf8')):null;
export const project=candidate?resolve(root,'output/showcase-candidate',basename(candidateRecord.consumer),'examples/developer-site'):source;
export async function prepare(){
 if(!candidate)return;
 const record=candidateRecord;
 const base=resolve(project,'../..'),consumer=record.consumer,slash=p=>p.replaceAll('\\','/');
 await cp(source,project,{recursive:true,filter:p=>!/[\\/](node_modules|\.next)([\\/]|$)/.test(p)&&!p.endsWith('.tsbuildinfo')});
 for(const name of ['af04','af05'])await cp(resolve(root,'scripts',name),resolve(base,'scripts',name),{recursive:true});
 await mkdir(base,{recursive:true});
 const modules=resolve(base,'node_modules');
 try{const stat=await lstat(modules);if(!stat.isSymbolicLink())throw Error('Candidate dependency directory must be a junction');await unlink(modules);}catch(e){if(e.code!=='ENOENT')throw e;}
 await symlink(resolve(consumer,'node_modules'),modules,'junction');
 for(const name of ['next','typescript','@types/react','@types/react-dom','@types/node','@tailwindcss/postcss','postcss','tailwindcss','tailwindcss-animate']){
  const dest=resolve(consumer,'node_modules',name);await mkdir(dirname(dest),{recursive:true});try{await symlink(resolve(root,'node_modules',name),dest,'junction');}catch(e){if(e.code!=='EEXIST')throw e;}
 }
 const ds=resolve(consumer,'node_modules/@vxture/design-system');
 await build({entryPoints:[resolve(ds,'dist/index.mjs')],outfile:resolve(project,'ds-runtime.mjs'),bundle:true,format:'esm',platform:'browser',external:['react','react-dom'],banner:{js:'import * as ReactPeer from "react"; import * as ReactDOMPeer from "react-dom"; const require = (name) => { if(name === "react") return ReactPeer; if(name === "react-dom") return ReactDOMPeer; throw new Error("Unexpected external " + name); };'},define:{'process.env.NODE_ENV':'"production"'}});
 const bundle=resolve(project,'ds-runtime.mjs');await writeFile(bundle,'"use client";\n'+(await readFile(bundle,'utf8')).replaceAll('"use client";',''));
 const css=(await readFile(resolve(source,'app/globals.css'),'utf8')).replace(/@(import|source) "([^"]+)"/g,(match,kind,path)=>{
  if(path==='tailwindcss')return match;
  if(kind==='source'&&path.includes('node_modules/@vxture/design-system'))return `@source "${slash(resolve(ds,'dist'))}"`;
  if(kind==='source'&&path==='./')return `@source "${slash(resolve(project,'app'))}"`;
  const target=path.startsWith('@vxture/design-system/')?resolve(ds,'src/'+path.slice('@vxture/design-system/'.length)):resolve(source,'app',path);
  return `@${kind} "${slash(target)}"`;
 });
 await writeFile(resolve(project,'app/globals.css'),css+`\n@source "${slash(resolve(consumer,'node_modules/@vxture/design-ui/dist'))}";\n@source "${slash(resolve(consumer,'node_modules/@vxture/design-system/dist'))}";\n`);
 const config=JSON.parse(await readFile(resolve(source,'tsconfig.json'),'utf8'));
 config.compilerOptions.paths={'@vxture/design-system':[resolve(ds,'dist/index.d.ts')]};
 for(const name of ['app-framework','app-framework-server','ai-framework','ai-framework-server']){const pkg=resolve(consumer,'node_modules/@vxturestudio',name),manifest=JSON.parse(await readFile(resolve(pkg,'package.json'),'utf8'));for(const [key,value] of Object.entries(manifest.exports)){const types=typeof value==='string'?value:value.types;if(types?.endsWith('.d.ts'))config.compilerOptions.paths['@vxturestudio/'+name+(key==='.'?'':key.slice(1))]=[resolve(pkg,types)];}}
 await writeFile(resolve(project,'tsconfig.json'),JSON.stringify(config,null,2));
 await writeFile(resolve(project,'next.config.mjs'),`import {resolve} from 'node:path';export default {experimental:{cpus:1,webpackBuildWorker:false,optimizePackageImports:['@phosphor-icons/react']},outputFileTracingRoot:${JSON.stringify(base)},webpack(c){c.resolve.alias['@vxture/design-system$']=resolve(${JSON.stringify(project)},'ds-runtime.mjs');return c;}};`);
 await writeFile(resolve(root,'output/showcase-candidate/input.json'),JSON.stringify({candidate,consumer,project,scope:'Local candidate showcase; sample transport, no live platform'},null,2));
}
