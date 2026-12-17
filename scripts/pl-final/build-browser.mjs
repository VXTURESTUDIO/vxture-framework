import {build} from 'esbuild';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
import {cp,mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..'),record=JSON.parse(await readFile(resolve(root,process.env.FW_ACCEPTANCE_OUTPUT??'output/pl-final/d','consumer/packed.json'),'utf8')),consumer=record.directory,web=resolve(consumer,'web');await mkdir(web,{recursive:true});
// Preserve public package imports: the host must execute installed tarballs, not a bundled source alias.
const examples=resolve(root,'examples/vxtpl-integration');
const hostEntries=(await readdir(examples)).filter(name=>name.endsWith('.ts')).map(name=>resolve(examples,name));
await build({entryPoints:hostEntries,outdir:resolve(consumer,'host'),bundle:false,platform:'node',format:'esm',target:'node24'});
await cp(resolve(root,'scripts/pl-final/browser-app.tsx'),resolve(web,'index.tsx'));
await build({entryPoints:[resolve(web,'index.tsx')],outfile:resolve(web,'app.js'),bundle:true,platform:'browser',format:'esm',jsx:'automatic',target:'es2022',define:{'process.env.NODE_ENV':'"development"'},sourcemap:true,metafile:true}).then(result=>writeFile(resolve(web,'browser-metafile.json'),JSON.stringify(result.metafile,null,2)));
const css='@import "tailwindcss" source(none);\n@import "@vxture/design-system/styles/globals.css";\n@import "@vxture/design-system/styles/brand.css";\n@import "@vxturestudio/app-framework/styles/shell.css";\n@source "../node_modules/@vxture/design-system/dist";\n@source "../node_modules/@vxture/design-ui/dist";\n@source "../node_modules/@vxturestudio/app-framework/dist";\n@source "./index.tsx";\n';
const input=resolve(web,'input.css');await writeFile(input,css);const result=await postcss([tailwind({base:consumer})]).process(css,{from:input,to:resolve(web,'app.css')});await writeFile(resolve(web,'app.css'),result.css);
console.log('Built isolated packed browser:',web);
