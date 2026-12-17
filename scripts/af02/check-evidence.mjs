/**
 * Require current packed/browser/mutation evidence and reject tampering.
 * @package vxture-framework-workspace
 * @layer Shared
 * @category acceptance
 * @author AI-Generated
 * @date 2026-12-01
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { posix, resolve } from 'node:path';
import { root, digest, inputDigest, buildDigest } from '../pf01/helpers.mjs';
const directory = resolve(root, 'output/af02');
const report = JSON.parse(await readFile(resolve(directory, 'report.json'), 'utf8'));
const manifest = JSON.parse(await readFile(resolve(root, 'packages/ai-framework/package.json'), 'utf8'));
const input = await inputDigest(), build = await buildDigest();
function check(r) {
  assert.equal(r.schemaVersion, 1); assert.equal(r.passed, true);
  assert.equal(r.scope, 'AF02 pure contracts; not AI UI, transport, tools, live authority or product integration');
  assert.equal(r.inputDigest, input); assert.equal(r.buildDigest, build);
  assert.equal(r.nodeTests, 25); assert.equal(r.types, true);
  assert.deepEqual(r.browserCases, ['model-completion-not-success', 'duplicate-is-idempotent', 'gap-requires-recovery', 'disconnect-does-not-cancel', 'late-scope-event-rejected', 'unknown-submit-no-retry', 'scope-change-clears-draft']);
  assert.deepEqual(r.negativeControls, ['model-completion-is-not-run-success', 'gap-rejection', 'scope-generation-isolation', 'confirmation-expiry', 'unknown-submission-block', 'terminal-resurrection']);
  assert.equal(r.artifact.name, manifest.name);
  assert.match(posix.dirname(r.artifact.file), /^tarball-[a-zA-Z0-9]+$/);
  assert.equal(posix.basename(r.artifact.file), `vxturestudio-ai-framework-${manifest.version}.tgz`);
  assert.equal(r.bundle.file, 'contracts-browser.js');
  const age = Date.now() - Date.parse(r.checkedAt); assert.ok(age >= -300000 && age <= 86400000);
}
check(report);
assert.equal(digest(await readFile(resolve(directory, report.artifact.file))), report.artifact.sha256);
assert.equal(digest(await readFile(resolve(directory, report.bundle.file))), report.bundle.sha256);
const mutations = [
  r => r.passed = false, r => r.nodeTests = 0, r => r.browserCases.pop(), r => r.negativeControls.pop(),
  r => r.inputDigest = 'stale', r => r.scope = 'live accepted', r => r.artifact.file = '../escape.tgz',
  r => r.artifact.file = posix.join(posix.dirname(r.artifact.file), 'vxturestudio-ai-framework-other.tgz'),
  r => r.types = false,
];
for (const mutate of mutations) {
  const changed = structuredClone(report); mutate(changed); assert.throws(() => check(changed));
}
console.log(`AF02 freshness, actual artifact hashes and ${mutations.length} evidence tamper controls passed.`);
