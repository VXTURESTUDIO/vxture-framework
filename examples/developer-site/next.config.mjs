import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
export default {experimental:{cpus:1},outputFileTracingRoot:root,webpack(config){config.resolve.alias['@vxturestudio/ai-framework-server']=resolve(root,'packages/ai-framework-server/dist');config.resolve.alias['@vxturestudio/ai-framework']=resolve(root,'packages/ai-framework/dist');config.resolve.alias['@vxturestudio/app-framework']=resolve(root,'packages/framework/dist');return config;}};
