import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=resolve(import.meta.dirname,'../..'),stage=process.env.FW_D_STAGE,design=process.env.FW_D_DESIGN_STAGE;
if(!stage||!design)throw Error('Explicit isolated Framework and DS stages required');
export async function resolveHook(specifier,context,nextResolve){
 const match=/^(@vxturestudio\/(?:app-framework|app-framework-server|ai-framework|ai-framework-server)|@vxture\/(?:design-tokens|design-ui|design-system))(\/.*)?$/.exec(specifier);
 if(match){
  const folders={'app-framework':'framework','app-framework-server':'framework-server','ai-framework':'ai-framework','ai-framework-server':'ai-framework-server'};
  const name=match[1].split('/')[1],base=resolve(match[1].startsWith('@vxturestudio/')?stage:design,'packages',folders[name]??name);
  const manifest=JSON.parse(await readFile(resolve(base,'package.json'),'utf8')),entry=manifest.exports[match[2]?'.'+match[2]:'.'];
  const target=typeof entry==='string'?entry:entry?.import??entry?.node?.import;
  if(target)return {url:pathToFileURL(resolve(base,target)).href,shortCircuit:true};
 }
 if((specifier.startsWith('.')||specifier.startsWith('file:'))&&context.parentURL){
  const url=new URL(specifier,context.parentURL);
  if(url.protocol==='file:'){
   const rel=relative(root,fileURLToPath(url)).replaceAll('\\','/');
   if(/^packages\/(?:framework|framework-server|ai-framework|ai-framework-server)\/dist\//.test(rel))return {url:pathToFileURL(resolve(stage,rel)).href,shortCircuit:true};
  }
 }
 return nextResolve(specifier,context);
}
export {resolveHook as resolve};
