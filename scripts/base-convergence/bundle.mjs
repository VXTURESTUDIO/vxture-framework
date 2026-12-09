import {build} from 'esbuild';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..'),ds=process.env.DS_CANDIDATE_ROOT;
if(!ds)throw Error('Missing DS_CANDIDATE_ROOT');
await build({entryPoints:[resolve(ds,'packages/design-system/dist/index.mjs')],outfile:resolve(root,'output/base-convergence/ds-runtime.mjs'),bundle:true,format:'esm',platform:'browser',external:['react','react-dom'],define:{'process.env.NODE_ENV':'"test"'}});
