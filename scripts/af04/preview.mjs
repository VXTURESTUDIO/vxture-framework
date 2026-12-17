import {build} from 'esbuild';import postcss from 'postcss';import tailwind from '@tailwindcss/postcss';
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {resolve} from 'node:path';import {createServer} from 'node:http';
import {root} from '../pf01/helpers.mjs';
import {inlineFonts} from './fonts.mjs';
const output=resolve(root,'output/af04/preview');await mkdir(output,{recursive:true});
const source=await readFile(resolve(import.meta.dirname,'fixture.tsx'),'utf8');
const entry=resolve(output,'entry.tsx');await writeFile(entry,source+'\nimport {createRoot} from "react-dom/client";createRoot(document.getElementById("root")!).render(<AiDeveloperPage/>);');
const bundled=await build({entryPoints:[entry],bundle:true,write:false,jsx:'automatic',format:'iife',define:{'process.env.NODE_ENV':'"production"'},alias:{'@vxturestudio/ai-framework':resolve(root,'packages/ai-framework/dist'),'@vxturestudio/app-framework':resolve(root,'packages/framework/dist')},nodePaths:[resolve(root,'node_modules')]});
const js=bundled.outputFiles[0].text;
const slash=p=>p.replaceAll('\\','/');const style=['node_modules/@vxture/design-system/styles/globals.css','node_modules/@vxture/design-system/styles/fonts.css','packages/ai-framework/styles/panel.css','packages/framework/styles/auxiliary.css'].map(p=>`@import "${slash(resolve(root,p))}";`).join('\n')+`\n@source "${slash(resolve(root,'packages/ai-framework/dist'))}";\n@source "${slash(entry)}";`;
// Public style exports resolve to installed source styles, not package-root paths.
const {createRequire}=await import('node:module');const require=createRequire(resolve(root,'package.json'));
const fixed=style.replace(slash(resolve(root,'node_modules/@vxture/design-system/styles/globals.css')),slash(require.resolve('@vxture/design-system/styles/globals.css'))).replace(slash(resolve(root,'node_modules/@vxture/design-system/styles/fonts.css')),slash(require.resolve('@vxture/design-system/styles/fonts.css')));
const css=await inlineFonts((await postcss([tailwind()]).process(fixed,{from:resolve(output,'preview.css')})).css,output);
await writeFile(resolve(output,'preview.js'),js);await writeFile(resolve(output,'preview.css'),css);
const server=createServer(async(req,res)=>{try{if(req.url?.startsWith('/app.js')){res.setHeader('content-type','text/javascript');res.end(js);}else if(req.url?.startsWith('/app.css')){res.setHeader('content-type','text/css');res.end(css);}else if(req.url?.endsWith('/agent-32.png')||req.url?.endsWith('/agent-32.gif')){const suffix=req.url.endsWith('.gif')?'gif':'png';res.setHeader('content-type','image/'+suffix);res.end(await readFile(resolve(root,'node_modules/@vxture/design-system/assets/agent/agent-32.'+suffix)));}else{res.setHeader('content-type','text/html');res.end('<!doctype html><html><head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script>'+(process.argv.includes('--capture')?'<script src="https://mcp.figma.com/mcp/html-to-design/capture.js" async></script>':'')+'</body></html>');}}catch{res.statusCode=500;res.end('Preview resource unavailable');}});
server.listen(4118,'127.0.0.1',()=>console.log('AF04 source preview http://127.0.0.1:4118 (not packed or live authority)'));
