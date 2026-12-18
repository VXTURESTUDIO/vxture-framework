import { cp, mkdir, mkdtemp, readFile, writeFile, symlink, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = resolve(import.meta.dirname, '../..');
const ds = process.env.DS_CANDIDATE_ROOT;
if (!ds) throw Error('Set DS_CANDIDATE_ROOT to the verified DS checkout');
const output = resolve(root, 'output/base-convergence');
await mkdir(output, { recursive: true });
const stage = await mkdtemp(resolve(output, 'stage-'));
for (const file of ['package.json','tsconfig.json','tsconfig.base.json','pnpm-workspace.yaml']) await cp(resolve(root,file),resolve(stage,file));
await cp(resolve(root,'packages'),resolve(stage,'packages'), {recursive:true,filter:path=>!/[\\/](node_modules|dist)([\\/]|$)/.test(path)&&!path.endsWith('.tsbuildinfo')});
await symlink(resolve(root,'node_modules'),resolve(stage,'node_modules'),'junction');
const config = JSON.parse(await readFile(resolve(stage,'tsconfig.base.json'),'utf8'));
config.compilerOptions.baseUrl = stage;
config.compilerOptions.paths = {'@vxture/design-system':[resolve(ds,'packages/design-system/dist/index.d.ts')],'@vxture/design-system/server':[resolve(ds,'packages/design-system/dist/server.d.ts')]};
for (const folder of ['framework','framework-server','ai-framework','ai-framework-server']) {
  try { await access(resolve(root,'packages',folder,'node_modules')); await symlink(resolve(root,'packages',folder,'node_modules'),resolve(stage,'packages',folder,'node_modules'),'junction'); } catch {}
  const manifest = JSON.parse(await readFile(resolve(stage,'packages',folder,'package.json'),'utf8'));
  for (const [key,value] of Object.entries(manifest.exports)) {
    const file = typeof value === 'string' ? value : value.types;
    if (!file?.endsWith('.d.ts')) continue;
    const source = resolve(stage,'packages',folder,file.replace('./dist/','src/').replace('.d.ts','.ts'));
    let target=source;try { await access(source); } catch { target=source+'x'; }
    config.compilerOptions.paths[manifest.name+(key==='.'?'':key.slice(1))]=[target];
  }
}
await writeFile(resolve(stage,'tsconfig.base.json'),JSON.stringify(config,null,2));
const result=spawnSync(process.execPath,[resolve(root,'node_modules/typescript/bin/tsc'),'-b','--pretty','false'],{cwd:stage,encoding:'utf8',env:{...process.env,NODE_OPTIONS:'--max-old-space-size=1536'}});
await writeFile(resolve(output,'candidate-build.txt'),result.stdout+result.stderr);
await writeFile(resolve(output,'stage.json'),JSON.stringify({stage,ds,status:result.status},null,2));
console.log(result.stdout+result.stderr);console.log('Candidate stage:',stage);
process.exitCode=result.status??1;
