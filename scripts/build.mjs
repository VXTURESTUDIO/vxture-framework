import {spawnSync} from 'node:child_process';
import {readFile,cp} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
if(process.env.DS_CANDIDATE_ROOT){
 const stage=spawnSync(process.execPath,['scripts/base-convergence/stage.mjs'],{cwd:root,stdio:'inherit',windowsHide:true});if(stage.status!==0)process.exit(stage.status??1);
 const record=JSON.parse(await readFile(resolve(root,'output/base-convergence/stage.json'),'utf8'));
 for(const name of ['framework','framework-server','ai-framework','ai-framework-server'])await cp(resolve(record.stage,'packages',name,'dist'),resolve(root,'packages',name,'dist'),{recursive:true});
}else{
 const result=spawnSync(process.execPath,[resolve(root,'node_modules/typescript/bin/tsc'),'-b'],{cwd:root,stdio:'inherit',windowsHide:true});process.exitCode=result.status??1;
}
