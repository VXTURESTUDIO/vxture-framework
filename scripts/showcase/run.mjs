import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
const action=process.argv[2]??'dev';
if(action==='dev'){await import('./dev.mjs');}else{
const {prepare,root,project,nextBinary}=await import('./prepare.mjs');
await prepare();
if(!['dev','build','start'].includes(action))throw Error('Expected dev/build/start');
const args=[nextBinary,action,project,...(action==='build'?[]:['--hostname','127.0.0.1','--port',process.env.SHOWCASE_PORT??'4117'])];
const child=spawn(process.execPath,args,{cwd:root,windowsHide:true,stdio:'inherit',env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'}});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
child.on('exit',code=>process.exitCode=code??1);

}
