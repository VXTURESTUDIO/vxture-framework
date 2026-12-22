import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { STABLE_ACCEPTANCE, STABLE_DEFERRED } from '../scripts/release/channels.mjs';
import { digest, releaseSourceDigest, verifyReleaseEvidence } from '../scripts/release/evidence.mjs';

const sourceSha = 'a'.repeat(40), sourceDigest = 'b'.repeat(64);
async function removeScratch(root) {
  assert.equal(dirname(resolve(root)), resolve(tmpdir()));
  assert.ok(basename(root).startsWith('fw-release-'));
  await rm(root, { recursive: true, force: true });
}
test('stable package acceptance binds the exact commit and defers only real platform acceptance', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'fw-release-evidence-'));
  try {
    await mkdir(resolve(root, 'output/release/acceptance'), { recursive: true });
    const record = { schemaVersion: 1, sourceSha, sourceDigest, deferredAcceptance: [...STABLE_DEFERRED], acceptance: {} };
    for (const key of STABLE_ACCEPTANCE) { const path = 'output/release/acceptance/' + key + '.json', bytes = JSON.stringify({ key, result: 'fixture-only' }); await writeFile(resolve(root, path), bytes); record.acceptance[key] = { status: 'passed', artifacts: [{ path, sha256: digest(bytes) }] }; }
    const options = { root, sourceSha, sourceDigest };
    assert.match(await verifyReleaseEvidence(record, options), /^[a-f0-9]{64}$/);
    const mutations = [r => { r.sourceSha = 'c'.repeat(40); }, r => { r.sourceDigest = 'c'.repeat(64); }, r => { delete r.acceptance.vxtplAcceptance; }, r => { r.deferredAcceptance = []; }, r => { r.deferredAcceptance.push('userVisualAcceptance'); }, r => { r.acceptance.realPlatformAcceptance = r.acceptance.packedConsumers; }, r => { r.acceptance.userVisualAcceptance.artifacts = []; }, r => { r.acceptance.figmaParity.artifacts[0].path = '../outside.json'; }, r => { r.acceptance.figmaParity.artifacts[0].path = 'output/release/acceptance/../../outside.json'; }, r => { r.acceptance.figmaParity.artifacts[0].sha256 = 'd'.repeat(64); }, r => { r.acceptance.figmaParity.artifacts = r.acceptance.packedConsumers.artifacts; }];
    for (const mutate of mutations) { const value = structuredClone(record); mutate(value); await assert.rejects(verifyReleaseEvidence(value, options)); }
    await writeFile(resolve(root, record.acceptance.packedConsumers.artifacts[0].path), 'changed');
    await assert.rejects(verifyReleaseEvidence(record, options), /changed/);
    await assert.rejects(verifyReleaseEvidence(record, { ...options, canonical: async path => path.endsWith('frameworkImplementation.json') ? resolve(root, 'outside.json') : path }), /link escapes/);
  } finally { await removeScratch(root); }
});
test('source digest includes untracked source/checker files and ignores build outputs', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'fw-release-source-'));
  try {
    for (const directory of ['packages', 'scripts', 'tests', 'tools/dev-showcase/src', 'examples/vxtpl-integration', 'examples/developer-site/app', '.github/workflows']) await mkdir(resolve(root, directory), { recursive: true });
    for (const name of ['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'tsconfig.json', 'tsconfig.base.json', 'release-policy.json', 'release-candidate.json', 'release-ai-candidate.json', 'framework-boundaries.json', 'vitest.config.mts']) await writeFile(resolve(root, name), '{}');
    await writeFile(resolve(root, 'scripts/check.mjs'), 'check\r\n');
    const first = await releaseSourceDigest(root);
    await writeFile(resolve(root, 'scripts/check.mjs'), 'check\n');assert.equal(await releaseSourceDigest(root), first);
    await mkdir(resolve(root, 'packages/dist'));await writeFile(resolve(root, 'packages/dist/build.js'), 'output');assert.equal(await releaseSourceDigest(root), first);
    await writeFile(resolve(root, 'packages/new.ts'), 'new-input');assert.notEqual(await releaseSourceDigest(root), first);
  } finally { await removeScratch(root); }
});
