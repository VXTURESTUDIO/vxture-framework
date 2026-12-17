import {writeFile} from 'node:fs/promises';import {resolve} from 'node:path';import {root,pnpm} from '../pf01/helpers.mjs';
pnpm(['build']);pnpm(['exec','tsc','--noEmit','-p','examples/vxtpl-integration/tsconfig.json']);
await import('./build-adapters.mjs');await writeFile(resolve(root,'output/af06/compiled/package.json'),'{"type":"module"}');
await import('./test-bindings.mjs');await import('./test-postgres.mjs');
