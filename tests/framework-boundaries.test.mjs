import assert from 'node:assert/strict';
import test from 'node:test';
import { boundaryPolicy, assertImport, assertSource, assertWorkspace } from '../scripts/check-framework-boundaries.mjs';
const [app, server, ai, aiServer] = boundaryPolicy.packages;
test('implemented packages satisfy actual source and manifest boundaries', assertWorkspace);
test('App and AI remain independently composable', () => {
  for (const [owner, target] of [[app, ai.name], [ai, app.name], [server, aiServer.name], [aiServer, server.name]]) assert.throws(() => assertImport(owner, target));
  assertImport(app, '@vxture/design-system'); assert.throws(() => assertImport(ai, '@vxture/design-system'));
  assertImport(server, app.name + '/contracts'); assertImport(aiServer, ai.name + '/contracts');
  assert.throws(() => assertImport(server, app.name + '/react'));
});
test('server visual dependencies and browser infrastructure are rejected', () => {
  for (const owner of [server, aiServer]) for (const target of ['react', 'react/jsx-runtime', 'react-dom/client', '@vxture/design-system']) assert.throws(() => assertImport(owner, target));
  for (const owner of [app, ai]) for (const target of ['node:crypto', 'jose', 'redis', 'ioredis']) assert.throws(() => assertImport(owner, target));
});
test('static, reexport, dynamic and type imports cannot bypass boundaries', () => {
  for (const source of ["import x from '@vxturestudio/ai-framework';", "export * from '@vxturestudio/ai-framework';", "import('@vxturestudio/ai-framework');", "type X = import('@vxturestudio/ai-framework').X;", "require('@vxturestudio/ai-framework');", 'import(target);', "import x from '../../ai-framework/src/index.js';", "import x from '@vxturestudio/product-framework';"]) assert.throws(() => assertSource(app, source));
  assertSource(app, "// import('@vxturestudio/ai-framework')\nconst example = 'import(target)';");
});


test('AI controller/contracts stay pure while the explicit React entry may consume DS',()=>{
 for(const entry of ['contracts','controller']) for(const target of ['react','react/jsx-runtime','@vxture/design-system','@vxturestudio/app-framework']) assert.throws(()=>assertSource(ai,`import x from '${target}';`,new URL(`../packages/ai-framework/src/${entry}/index.ts`,import.meta.url).pathname.replace(/^\/(?:([A-Za-z]:))/, '$1')));
 assertImport(ai,'@vxture/design-system',new URL('../packages/ai-framework/src/react/index.tsx',import.meta.url).pathname.replace(/^\/(?:([A-Za-z]:))/, '$1'));
});
