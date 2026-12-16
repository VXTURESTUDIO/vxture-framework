import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
const root = resolve(import.meta.dirname, '../..');
const record = JSON.parse(await readFile(resolve(root, 'output/base-convergence/packed.json'), 'utf8'));
// Linked transitive packages can contain another React peer. Bundle their code
// while leaving the host renderer and React external, as the React test harness does.
const target = resolve(root, 'output/home-restoration/packed-runtime.mjs');
await build({ stdin: { resolveDir: record.consumer, contents: `
  import * as ui from '@vxture/design-system';
  import * as app from '@vxturestudio/app-framework/pages/react';
  import * as client from '@vxturestudio/app-framework/client';
  import * as shell from '@vxturestudio/app-framework/shell/react';
  export {ui,app,client,shell};
` }, outfile: target, bundle: true, format: 'esm', platform: 'node', external: ['react', 'react-dom', 'react-dom/*'],
  banner: { js: "import {createRequire as homeRequire} from 'node:module'; const require = homeRequire(import.meta.url);" } });
const [{ ui, app, client, shell }, React, server] = await Promise.all([import(pathToFileURL(target).href), import('react'), import('react-dom/server')]);
for (const name of ['ProductShellConfigurationProvider', 'ProductShellPage']) assert.equal(typeof shell[name], 'function', name);
for (const name of ['HeroBanner', 'WorkspaceIllustration', 'WorkCard', 'StageProgress']) assert.equal(typeof ui[name], 'function', name);
for (const name of ['WorkspaceHomePage', 'RecentWorkGrid']) assert.equal(typeof app[name], 'function', name);
assert.equal(typeof client.createHeadlineRotation, 'function');
const html = server.renderToStaticMarkup(React.createElement(app.WorkspaceHomePage, {
  hero: { title: 'Packed workspace', eyebrow: 'Workspace', actions: [{ id: 'start', label: 'Start', href: '/assistant' }] },
  recentWork: { status: 'ready', items: [{ id: 'one', title: 'Packed task', kind: 'Task', updatedAt: '2026-12-11T00:00:00Z', href: '/work/one', status: { label: 'Paused', tone: 'warning' }, assistant: { name: 'Agent', state: 'paused', label: 'Paused' }, progress: { label: 'Progress', percent: 50, stages: [{ id: 'one', label: 'Run', state: 'current' }] } }] },
}));
assert.match(html, /data-slot="workspace-home"/);
assert.match(html, /data-slot="work-card"/);
assert.match(html, /data-agent-state="paused"/);
assert.match(html, /aria-valuenow="50"/);
assert.match(html, /href="\/work\/one"/);
const css = await readFile(resolve(record.consumer, 'node_modules/@vxture/design-system/src/styles/workspace.css'), 'utf8');
assert.match(css, /prefers-reduced-motion/);
await writeFile(resolve(root, 'output/home-restoration/packed-consumer.json'), JSON.stringify({
  status: 'passed', mode: 'Seven actual candidate tarballs, extracted with linked external dependencies',
  consumer: record.consumer, packages: record.packages, components: ['HeroBanner', 'WorkspaceIllustration', 'WorkCard', 'StageProgress', 'WorkspaceHomePage', 'RecentWorkGrid'],
  rendered: ['hero', 'task', 'progress', 'paused agent', 'native links'], shellExports: ['ProductShellConfigurationProvider', 'ProductShellPage'], cssIncluded: true,
}, null, 2));
console.log('Home public exports, SSR and CSS verified from candidate tarballs.');
