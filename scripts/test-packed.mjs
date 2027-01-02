import assert from 'node:assert/strict';
import { readFile, readdir, realpath, mkdir, mkdtemp, writeFile, access } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { root, output, run, pnpm, digest, buildDigest, inputDigest, installConsumer, write } from './pf01/helpers.mjs';
import { assertPackageSafety } from './pf03/package-policy.mjs';

pnpm(['build']);
await mkdir(output, { recursive: true });
const packDirectory = await mkdtemp(resolve(output, 'tarballs-'));
for (const name of ['framework', 'framework-server']) pnpm(['pack', '--pack-destination', packDirectory], resolve(root, 'packages', name));
const artifacts = [];
for (const file of await readdir(packDirectory)) {
  const path = resolve(packDirectory, file);
  const entries = run('tar', ['-tf', path]).stdout.trim().split(/\r?\n/);
  assert.ok(entries.every(entry => /^package\/(?:dist\/|styles\/(?:gates\.css|shell\.css|auxiliary\.css|entry-motif\.svg)$|README\.md$|package\.json$)/.test(entry) && !entry.includes('..')), 'Unexpected package content');
  const manifest = JSON.parse(run('tar', ['-xOf', path, 'package/package.json']).stdout);
  const sourceManifest = JSON.parse(await readFile(resolve(root, 'packages', manifest.name.endsWith('-server') ? 'framework-server' : 'framework', 'package.json'), 'utf8'));
  assert.equal(manifest.private, sourceManifest.private, 'Packing must preserve the reviewed publication state');
  assert.ok(!JSON.stringify(manifest).includes('workspace:'), 'Packed dependencies must resolve outside workspace');
  const sourceEntries = entries.filter(entry => /\.(?:js|ts|css|svg)$/.test(entry));
  const source = run('tar', ['-xOf', path, ...sourceEntries]).stdout;
  assertPackageSafety(manifest.name, source);
  for (const entry of entries.filter(entry => entry.endsWith('react/index.js') || entry.endsWith('gates/react.js') || entry.endsWith('shell/react.js') || entry.endsWith('resources/react.js') || entry.endsWith('auxiliary/react.js'))) {
    assert.match(run('tar', ['-xOf', path, entry]).stdout, /^"use client";/);
  }
  artifacts.push({ name: manifest.name, path, sha256: digest(await readFile(path)) });
}
assert.equal(artifacts.length, 2);
const pure = await installConsumer(artifacts);
await assert.rejects(access(resolve(pure, 'node_modules/react')), 'Pure server/contracts consumer must not install React');
await write(pure, 'pure.mjs', `
import assert from 'node:assert/strict';
import {CONTRACT_VERSION,parseProductRoutePolicy,safePlaneReturnTo} from '@vxturestudio/app-framework/contracts';
import {isExactDecimal,validateHistoryQuery} from '@vxturestudio/app-framework/resources';
import {parseStaffCommand} from '@vxturestudio/app-framework/mutations';
import {createPreferenceAdapter} from '@vxturestudio/app-framework/shell/preferences';
import {resolveShellToolPreset} from '@vxturestudio/app-framework/shell/tools';
const preferences=createPreferenceAdapter({namespace:'packed:customer',locales:['ja-JP'],defaults:{mode:'system',density:'default',fontSize:'default',locale:'ja-JP',contentWidth:'default'}});
assert.equal(preferences.read().locale,'ja-JP');preferences.dispose();
assert.deepEqual(resolveShellToolPreset([{key:'settings',functionKey:'open-settings'},{key:'theme',functionKey:'toggle-theme'}]).map(t=>t.key),['theme','settings']);
assert.equal(typeof parseStaffCommand,'function');
assert.ok(isExactDecimal('9999999999999999999.1'));assert.equal(typeof validateHistoryQuery,'function');
import {createFrameworkRuntime,parseCommercialEnvelope,CustomerProtocolError,createRedisCommercialCache,createCustomerProtocolRuntime,createCustomerApp,createRedisRpStore,basicClientAuthorization,projectHistoryPage} from '@vxturestudio/app-framework-server';
assert.equal(CONTRACT_VERSION,1);
const routePolicy=parseProductRoutePolicy([{prefix:'/shared-work',parameter:'as'}]);
assert.equal(safePlaneReturnTo('workforce','/shared-work?as=workforce',routePolicy),'/shared-work?as=workforce');
assert.equal(safePlaneReturnTo('workforce','/shared-work?as=customer',routePolicy),'/operations');
assert.equal(typeof projectHistoryPage,'function');
const runtime=createFrameworkRuntime({productCode:'fixturea',issuer:'https://accounts.example',clientId:'a',plane:'workforce',environment:'stable',configGeneration:1});
assert.match(runtime.displayScope({plane:'workforce',subject:'fixture-person'}),/^[a-f0-9]{64}$/);
runtime.dispose();
assert.equal(typeof createRedisCommercialCache,'function');
assert.equal(typeof createCustomerProtocolRuntime,'function');
assert.equal(typeof createCustomerApp,'function');assert.equal(typeof createRedisRpStore,'function');
assert.equal(typeof basicClientAuthorization,'function');
assert.throws(()=>parseCommercialEnvelope({workspace_id:'fixture',product:'fixturea'},'fixture','fixturea'),CustomerProtocolError);
`);
run(process.execPath, ['pure.mjs'], pure);
run(process.execPath, ['--input-type=commonjs', '-e',
  "require('node:assert/strict').equal(typeof require('@vxturestudio/app-framework/shell').createProductCatalog, 'function')"], pure);
run(process.execPath, ['--conditions=react-server', 'pure.mjs'], pure);
const browserFailure = run(process.execPath, ['--conditions=browser', 'pure.mjs'], pure, 1);
assert.match(browserFailure.stderr, /ERR_PACKAGE_PATH_NOT_EXPORTED/);

const deps = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8')).devDependencies;
const fixtureDependencies = ['@types/node', '@types/react', '@types/react-dom', 'typescript', 'react', 'react-dom', 'next', 'esbuild'];
const serverManifest = JSON.parse(await readFile(resolve(root, 'packages/framework-server/package.json'), 'utf8'));
const consumer = await installConsumer(artifacts, {
  ...Object.fromEntries(fixtureDependencies.map(key => [key, deps[key]])),
  jose: serverManifest.dependencies.jose,
});
const consumerPath = await realpath(consumer);
for (const item of artifacts) {
  const packagePath = await realpath(resolve(consumer, 'node_modules', item.name));
  const inside = relative(consumerPath, packagePath);
  assert.ok(inside && !isAbsolute(inside) && !inside.startsWith('..'), 'Consumer resolved workspace sources');
}
await write(consumer, 'ssr.mjs', `
import assert from 'node:assert/strict';
import React from 'react';
import {renderToString} from 'react-dom/server';
import {FrameworkProvider,useFrameworkSnapshot} from '@vxturestudio/app-framework/react';
const snapshot={schemaVersion:1,plane:'workforce',status:'authenticated',scopeKey:'fixture-scope',person:{displayName:'Packed fixture'}};
function Child(){return React.createElement('span',null,useFrameworkSnapshot().person.displayName);}
assert.match(renderToString(React.createElement(FrameworkProvider,{snapshot},React.createElement(Child))),/Packed fixture/);
assert.throws(()=>renderToString(React.createElement(Child)),/FrameworkProvider/);
`);
run(process.execPath, ['ssr.mjs'], consumer);
await write(consumer, 'type-check.ts', `
import {parseSessionSnapshot,type SessionSnapshot} from '@vxturestudio/app-framework/contracts';
import {createFrameworkRuntime} from '@vxturestudio/app-framework-server';
import {FrameworkProvider} from '@vxturestudio/app-framework/react';
const snapshot:SessionSnapshot={schemaVersion:1,plane:'workforce',status:'anonymous',scopeKey:null,person:null};
parseSessionSnapshot(snapshot); void FrameworkProvider;
// @ts-expect-error Workforce snapshots cannot carry tenant context.
const invalid:SessionSnapshot={...snapshot,workspace:null};
// @ts-expect-error Runtime plane cannot come from an arbitrary role string.
createFrameworkRuntime({productCode:'fixturea',issuer:'https://accounts.example',clientId:'a',plane:'owner',environment:'stable',configGeneration:1});
void invalid;
`);
run(process.execPath, [resolve(root, 'node_modules/typescript/bin/tsc'), '--strict', '--noEmit', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', '--target', 'ES2022', 'type-check.ts'], consumer);
await writeFile(resolve(output, 'packed.json'), JSON.stringify({ consumer, pureConsumer: pure, artifacts,
  buildDigest: await buildDigest(), inputDigest: await inputDigest(),
  passed: ['node', 'react-server-condition', 'no-react-server-install', 'browser-condition-denial', 'react-ssr', 'types', 'content-scan'] }, null, 2));
console.log('Two App tarballs installed and verified in isolated consumers; Node/RSC-condition/SSR/types/content checks passed.');
