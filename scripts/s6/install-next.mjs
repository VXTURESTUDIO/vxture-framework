import {readFile,writeFile,lstat,unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'../..'),record=JSON.parse(await readFile(resolve(root,'output/s6-acceptance/consumer/packed.json'),'utf8')),directory=record.directory;
const names=['next','typescript','@types/react','@types/react-dom','@types/node','@tailwindcss/postcss','postcss','tailwindcss','tailwindcss-animate','next-themes'];
const source=JSON.parse(await readFile(resolve(root,'package.json'),'utf8')),manifest=JSON.parse(await readFile(resolve(directory,'package.json'),'utf8'));
for(const name of names){const path=resolve(directory,'node_modules',name);try{if((await lstat(path)).isSymbolicLink())await unlink(path);}catch(e){if(e.code!=='ENOENT')throw e;}manifest.dependencies[name]=source.devDependencies[name];}
await writeFile(resolve(directory,'package.json'),JSON.stringify(manifest,null,2));
const install=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['install','--ignore-scripts','--no-audit','--no-fund'],{cwd:directory,encoding:'utf8',shell:process.platform==='win32',windowsHide:true,timeout:240000,maxBuffer:8e6});
await writeFile(resolve(root,'output/s6-acceptance/consumer/next-install.txt'),install.stdout+install.stderr);
if(install.status!==0)throw Error('Clean Next dependency installation failed');
for(const name of names)if((await lstat(resolve(directory,'node_modules',name))).isSymbolicLink())throw Error('Host runtime dependency escaped clean consumer: '+name);
console.log('Clean Next host dependencies installed without workspace junctions.');
