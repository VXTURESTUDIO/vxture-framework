import {copyFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export const root=fileURLToPath(new URL('../../',import.meta.url));
export const project=resolve(root,'examples/developer-site');
export async function prepare(){
 await mkdir(resolve(project,'public'),{recursive:true});
 for(const ext of ['gif','png'])await copyFile(resolve(root,'node_modules/@vxture/design-system/assets/agent/agent-32.'+ext),resolve(project,'public/agent.'+ext));
}
