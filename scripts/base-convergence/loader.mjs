import {readFile} from 'node:fs/promises';
import {resolve as pathResolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const root=pathResolve(import.meta.dirname,'../..'),record=JSON.parse(await readFile(pathResolve(root,'output/base-convergence/packed.json'),'utf8'));
const require=createRequire(pathResolve(record.consumer,'package.json'));
export async function resolveHook(specifier,context,nextResolve){
 if(specifier==='react'||specifier.startsWith('react/')||specifier==='react-dom'||specifier.startsWith('react-dom/')||specifier.startsWith('@vxture/')||specifier.startsWith('@vxturestudio/')){
  try {
    if(specifier.startsWith('@vxture/')||specifier.startsWith('@vxturestudio/')){
      const parts=specifier.split('/'),name=parts.slice(0,2).join('/'),key=parts.length===2?'.':'./'+parts.slice(2).join('/');
      const manifest=JSON.parse(await readFile(pathResolve(record.consumer,'node_modules',name,'package.json'),'utf8'));
      const entry=manifest.exports[key],target=typeof entry==='string'?entry:entry.import??entry.node?.import;
      if(target)return {url:pathToFileURL(pathResolve(record.consumer,'node_modules',name,target)).href,shortCircuit:true};
    }
    return {url:pathToFileURL(require.resolve(specifier)).href,shortCircuit:true};
  }catch{}
 }
 return nextResolve(specifier,context);
}
export {resolveHook as resolve};
