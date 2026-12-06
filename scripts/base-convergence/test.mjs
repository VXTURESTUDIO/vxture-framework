import {readFile,cp,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'../..'),record=JSON.parse(await readFile(resolve(root,'output/base-convergence/stage.json'),'utf8'));
if(record.status!==0)throw Error('Candidate build must pass');
for(const name of ['framework','framework-server','ai-framework','ai-framework-server']) await cp(resolve(record.stage,'packages',name,'dist'),resolve(root,'packages',name,'dist'),{recursive:true});
const run=spawnSync(process.execPath,['--loader',pathToFileURL(resolve(root,'scripts/base-convergence/loader.mjs')).href,'--test','--test-concurrency=1','tests/*.test.mjs'],{cwd:root,encoding:'utf8',maxBuffer:16e6,env:{...process.env,NODE_OPTIONS:'--max-old-space-size=1536'},windowsHide:true});
await writeFile(resolve(root,'output/base-convergence/source-tests.txt'),run.stdout+run.stderr);console.log((run.stdout+run.stderr).slice(-5000));process.exitCode=run.status??1;
