import {spawnSync} from 'node:child_process';
const run=(file,args)=>{const result=spawnSync(file,args,{stdio:'inherit',windowsHide:true});if(result.status!==0)process.exit(result.status??1);};
run(process.execPath,['scripts/build.mjs']);
if(process.env.DS_CANDIDATE_ROOT){run(process.execPath,['scripts/base-convergence/pack.mjs']);run(process.execPath,['scripts/base-convergence/test.mjs']);}
else run(process.execPath,['--test','tests/*.test.mjs']);
