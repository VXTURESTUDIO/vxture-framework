import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { getConsumer, output, digest } from './pf01/helpers.mjs';

const packed = await getConsumer();
const { consumer } = packed;
const good = await build({ stdin: { contents: `import {parseSessionSnapshot} from '@vxturestudio/product-framework/contracts';
import {createScopeCoordinator} from '@vxturestudio/product-framework/client';
import {FrameworkProvider} from '@vxturestudio/product-framework/react';
globalThis.fixture={parseSessionSnapshot,createScopeCoordinator,FrameworkProvider};`, resolveDir: consumer },
  bundle: true, platform: 'browser', format: 'esm', write: false, metafile: true });
const code = good.outputFiles[0].text;
assert.ok(!/node:crypto|randomBytes|createFrameworkRuntime|PF01_SECRET_CANARY/.test(code));
assert.ok(Object.keys(good.metafile.inputs).every(file => !file.includes('framework-server')));
let rejected = false;
try {
  await build({ stdin: { contents: `import {createFrameworkRuntime} from '@vxturestudio/product-framework-server';
globalThis.fixture=createFrameworkRuntime;`, resolveDir: consumer }, bundle: true, platform: 'browser', write: false, logLevel: 'silent' });
} catch (error) {
  assert.ok(error.errors.some(item => item.text.includes('Could not resolve') && item.text.includes('product-framework-server')));
  rejected = true;
}
assert.equal(rejected, true, 'Browser import of server package must fail at build time');
await writeFile(resolve(output, 'browser-fixture.js'), code);
await writeFile(resolve(output, 'browser.json'), JSON.stringify({ passed: true, buildDigest: packed.buildDigest,
  inputDigest: packed.inputDigest, bundle: { file: 'browser-fixture.js', sha256: digest(code) },
  browserInputs: Object.keys(good.metafile.inputs), negativeControl: 'server-import-rejected' }, null, 2));
console.log('Packed frontend browser bundle passed; direct server import rejected during browser build.');
