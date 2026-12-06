import {readFile,writeFile,mkdir,cp,symlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {build} from 'esbuild';
const root=resolve(import.meta.dirname,'../..'),output=resolve(root,'output/base-convergence');
const record=JSON.parse(await readFile(resolve(output,'packed.json'),'utf8')),project=resolve(record.consumer,'next-app');
await mkdir(resolve(project,'app'),{recursive:true});
await cp(resolve(root,'examples/developer-site/app/components/page.tsx'),resolve(project,'app/page.tsx'));
await writeFile(resolve(project,'package.json'),JSON.stringify({type:'module',private:true}));
await writeFile(resolve(project,'tsconfig.json'),JSON.stringify({compilerOptions:{target:'ES2022',module:'esnext',moduleResolution:'bundler',jsx:'preserve',strict:true,noEmit:true,esModuleInterop:true,skipLibCheck:false,plugins:[{name:'next'}]},include:['next-env.d.ts','**/*.ts','**/*.tsx','.next/types/**/*.ts'],exclude:['node_modules']}));
await writeFile(resolve(project,'app/layout.tsx'),`import type {ReactNode} from 'react';import './globals.css';export default function Layout({children}:{children:ReactNode}){return <html lang="en"><body>{children}</body></html>}`);
const slash=p=>p.replaceAll('\\','/');
await writeFile(resolve(project,'app/globals.css'),`@import "tailwindcss" source(none);@import "@vxture/design-system/styles/globals.css";@source "./";@source "${slash(resolve(record.consumer,'node_modules/@vxture/design-ui/dist'))}";@source "${slash(resolve(record.consumer,'node_modules/@vxture/design-system/dist'))}";@source "${slash(resolve(record.consumer,'node_modules/@vxturestudio/app-framework/dist'))}";`);
await writeFile(resolve(project,'postcss.config.mjs'),`export default {plugins:{'@tailwindcss/postcss':{base:process.cwd()}}};`);
// Prebundle only the unpacked candidate dependencies; React remains a peer.
await build({entryPoints:[resolve(record.consumer,'node_modules/@vxture/design-system/dist/index.mjs')],outfile:resolve(project,'ds-runtime.mjs'),bundle:true,format:'esm',platform:'browser',external:['react','react-dom'],banner:{js:'import * as ReactPeer from "react"; import * as ReactDOMPeer from "react-dom"; const require = (name) => { if(name === "react") return ReactPeer; if(name === "react-dom") return ReactDOMPeer; throw new Error("Unexpected external " + name); };'},define:{'process.env.NODE_ENV':'"production"'}});
const bundlePath=resolve(project,'ds-runtime.mjs');const bundleText=await readFile(bundlePath,'utf8');await writeFile(bundlePath,'"use client";\n'+bundleText.replaceAll('"use client";',''));
await writeFile(resolve(project,'next.config.mjs'),`import {resolve} from 'node:path';export default {experimental:{cpus:1,webpackBuildWorker:false,optimizePackageImports:['@phosphor-icons/react/ssr','@phosphor-icons/react']},webpack(c){c.resolve.alias['@vxture/design-system$']=resolve('ds-runtime.mjs');return c;}};`);
for(const name of ['next','typescript','@types/react','@types/react-dom','@types/node','@tailwindcss/postcss','postcss','tailwindcss','tailwindcss-animate']){const dest=resolve(record.consumer,'node_modules',name);try{await mkdir(resolve(dest,'..'),{recursive:true});await symlink(resolve(root,'node_modules',name),dest,'junction');}catch(error){if(error.code!=='EEXIST')throw error;}}
const result=spawnSync(process.execPath,[resolve(root,'node_modules/next/dist/bin/next'),'build',project],{cwd:project,encoding:'utf8',timeout:240000,maxBuffer:12e6,env:{...process.env,NEXT_TELEMETRY_DISABLED:'1',NODE_OPTIONS:'--max-old-space-size=1024'},windowsHide:true});
await writeFile(resolve(output,'next-build.txt'),result.stdout+result.stderr);await writeFile(resolve(output,'next.json'),JSON.stringify({project,status:result.status,error:result.error?.code??null},null,2));console.log((result.stdout+result.stderr).slice(-4500));process.exitCode=result.status??1;
