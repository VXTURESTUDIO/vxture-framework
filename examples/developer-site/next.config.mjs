import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
export default {experimental:{cpus:1},outputFileTracingRoot:root,webpack(config){config.resolve.alias['@vxturestudio/product-framework']=resolve(root,'packages/framework/dist');return config;}};
