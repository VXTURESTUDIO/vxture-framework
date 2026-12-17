import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import { getConsumer, output, digest } from './pf01/helpers.mjs';

const packed = await getConsumer();
for (const required of ['node', 'react-server-condition', 'no-react-server-install',
  'browser-condition-denial', 'react-ssr', 'types', 'content-scan']) assert.ok(packed.passed.includes(required));
async function artifact(item) {
  const path = resolve(output, item.file);
  const local = relative(output, path);
  assert.ok(local && !local.startsWith('..') && !isAbsolute(local), 'Evidence path outside output');
  assert.equal(digest(await readFile(path)), item.sha256, 'Evidence artifact changed or missing');
}
for (const [file, negative] of [['browser.json', 'server-import-rejected'], ['next.json', 'client-server-import-build-rejected']]) {
  const report = JSON.parse(await readFile(resolve(output, file), 'utf8'));
  assert.equal(report.passed, true);
  assert.equal(report.buildDigest, packed.buildDigest, 'Build evidence is stale');
  assert.equal(report.inputDigest, packed.inputDigest, 'Source/checker evidence is stale');
  assert.equal(report.negativeControl, negative, 'Mandatory negative build control missing');
  if (file === 'browser.json') {
    assert.ok(report.bundle, 'Browser bundle evidence missing');
    await artifact(report.bundle);
  } else {
    assert.ok(report.html, 'Next HTML evidence missing');
    await artifact(report.html);
    assert.ok(Array.isArray(report.chunks), 'Next chunks evidence missing');
    assert.ok(report.chunks.length > 0);
    for (const chunk of report.chunks) await artifact(chunk);
  }
}
console.log('PF01 source, build, tarball and consumer artifacts match current positive/negative evidence.');
