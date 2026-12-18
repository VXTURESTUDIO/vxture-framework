import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export async function governanceSampleModule(){
 const root=process.cwd();let contracts;try{contracts=import.meta.resolve('@vxturestudio/app-framework/contracts');}catch{contracts=pathToFileURL(resolve('packages/framework/dist/contracts/index.js')).href;}const operations=pathToFileURL(resolve('packages/framework-server/dist/operations/index.js')).href;
 const toModule=async(source)=>{const {code}=await transform(source,{loader:'ts',format:'esm',target:'node24'});return 'data:text/javascript;base64,'+Buffer.from(code).toString('base64');};
 const model=await toModule((await readFile(resolve(root,'tools/dev-showcase/src/governance-model.ts'),'utf8')).replace('"@vxturestudio/app-framework/contracts"',JSON.stringify(contracts)));
 const server=await readFile(resolve(root,'tools/dev-showcase/src/governance-server.ts'),'utf8');
 return await toModule(server.replace('"@vxturestudio/app-framework/contracts"',JSON.stringify(contracts)).replace('"@vxturestudio/app-framework-server/operations"',JSON.stringify(operations)).replace('"./governance-model"',JSON.stringify(model)));
}

export async function governanceSample(){return import(await governanceSampleModule());}
