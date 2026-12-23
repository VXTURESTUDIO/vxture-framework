import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { RELEASE_PACKAGES, selectReleasePackages, assertPackedManifest } from '../scripts/release/matrix.mjs';
import { verifyReleaseArtifacts } from '../scripts/release/artifacts.mjs';
import { digest } from '../scripts/release/evidence.mjs';
import { STABLE_ACCEPTANCE } from '../scripts/release/channels.mjs';
import { assertReleaseReady, assertSuccessfulChecks, assertAcceptanceRun } from '../scripts/release/policy.mjs';

const policy = JSON.parse(readFileSync('release-policy.json', 'utf8'));
const bootstrap = RELEASE_PACKAGES.map(item => JSON.parse(readFileSync(item.directory + '/package.json', 'utf8')));
const packages = bootstrap.map(item => ({ ...item, private: false, version: '1.2.3' }));
const ready = { ...policy, stage: 'ready', readiness: Object.fromEntries(STABLE_ACCEPTANCE.map(key => [key, true])) };
const sourceSha = 'a'.repeat(40), evidenceDigest = 'b'.repeat(64);
const packed = source => ({ ...structuredClone(source), dependencies: source.dependencies && Object.fromEntries(Object.entries(source.dependencies).map(([name, version]) => [name, version === 'workspace:*' ? packages.find(item => item.name === name).version : version])) });
const record = (selection = 'all') => ({ schemaVersion: 1, sourceSha, acceptanceDigest: evidenceDigest, selection, artifacts: selectReleasePackages(policy, packages, selection).map(item => ({ name: item.name, version: '1.2.3', file: item.name.split('/')[1] + '.tgz', sha256: digest(item.name) })) });
const options = selection => ({ policy, packages, selection, sourceSha, evidenceDigest, readArchive: async file => { const item = packages.find(item => item.name.split('/')[1] + '.tgz' === file); return { bytes: Buffer.from(item.name), manifest: packed(item) }; } });

test('App, AI and full selections include core before its server dependency', () => {
  assert.equal(selectReleasePackages(policy, bootstrap).length, 4);
  for (const group of ['app', 'ai']) assert.deepEqual(selectReleasePackages(policy, bootstrap, group).map(item => item.name), [`@vxturestudio/${group}-framework`, `@vxturestudio/${group}-framework-server`]);
  assert.throws(() => selectReleasePackages(policy, bootstrap, 'arbitrary'));
  assert.throws(() => selectReleasePackages({ ...policy, packages: policy.packages.slice(0, 2) }, bootstrap), /four/);
});
test('publication matrix refuses missing, duplicate, foreign and loosely pinned source packages', () => {
  assert.throws(() => selectReleasePackages(policy, packages.slice(1)), /incomplete/);
  for (const mutate of [items => { items[2] = items[0]; }, items => { items[1].dependencies['@vxturestudio/app-framework'] = '^1.0.0'; }, items => { items[3].dependencies['@vxturestudio/other'] = 'workspace:*'; }]) {
    const value = structuredClone(packages); mutate(value); assert.throws(() => selectReleasePackages(policy, value));
  }
});
test('hypothetical reviewed four-package cohort passes while bootstrap remains blocked', () => {
  assertReleaseReady(ready, packages);
  assert.throws(() => assertReleaseReady({ ...policy, stage: 'planned' }, bootstrap), /not approved/);
  for (const key of ['vxtplAcceptance', 'userVisualAcceptance']) assert.throws(() => assertReleaseReady({ ...ready, readiness: { ...ready.readiness, [key]: false } }, packages), /Missing release acceptance/);
});
test('every selected immutable artifact is inspected before a caller can publish', async () => {
  for (const selection of ['all', 'app', 'ai']) await verifyReleaseArtifacts(record(selection), options(selection));
});
const mutations = [
  ['other source SHA', r => { r.sourceSha = 'c'.repeat(40); }],
  ['other acceptance', r => { r.acceptanceDigest = 'c'.repeat(64); }],
  ['other selection', r => { r.selection = 'ai'; }],
  ['missing AI server', r => { r.artifacts.pop(); }],
  ['duplicate identity', r => { r.artifacts[3] = r.artifacts[2]; }],
  ['wrong version', r => { r.artifacts[0].version = '9.0.0'; }],
  ['path traversal', r => { r.artifacts[0].file = '../other.tgz'; }],
  ['absolute path', r => { r.artifacts[0].file = '/other.tgz'; }],
  ['windows traversal', r => { r.artifacts[0].file = '..\\other.tgz'; }],
  ['same file twice', r => { r.artifacts[1].file = r.artifacts[0].file; }],
  ['changed tarball', r => { r.artifacts[0].sha256 = 'd'.repeat(64); }],
];
for (const [name, mutate] of mutations) test('rejects artifact set: ' + name, async () => { const value = record(); mutate(value); await assert.rejects(verifyReleaseArtifacts(value, options('all'))); });
test('packed exports, dependency keys, exact internal versions and peers must match validated source', () => {
  const source = packages[1];
  for (const mutate of [m => { m.exports = {}; }, m => { m.dependencies['@vxturestudio/app-framework'] = 'workspace:*'; }, m => { m.dependencies['@vxturestudio/app-framework'] = '^1.2.3'; }, m => { m.dependencies.extra = '1.0.0'; }, m => { m.peerDependencies = { other: '*' }; }, m => { m.private = true; }]) {
    const value = packed(source); mutate(value); assert.throws(() => assertPackedManifest(source, value, packages));
  }
});
test('required check must be the latest completed success for this exact commit, with complete pagination', () => {
  const result = { total_count: 1, check_runs: [{ id: 1, name: 'quality-gate', head_sha: sourceSha, status: 'completed', conclusion: 'success' }] };
  assertSuccessfulChecks(policy, sourceSha, result);
  for (const mutate of [r => { r.total_count = 101; }, r => { r.check_runs[0].head_sha = 'c'.repeat(40); }, r => { r.check_runs[0].status = 'queued'; }, r => { r.check_runs.push({ ...r.check_runs[0], id: 2, conclusion: 'failure' }); r.total_count++; }]) {
    const value = structuredClone(result); mutate(value); assert.throws(() => assertSuccessfulChecks(policy, sourceSha, value));
  }
});
test('acceptance evidence must originate from the successful same-repository main workflow run', () => {
  const run = { repository: { full_name: policy.repository }, head_repository: { full_name: policy.repository }, head_sha: sourceSha, head_branch: 'main', path: '.github/workflows/pl-final-validation.yml', status: 'completed', conclusion: 'success' };
  assertAcceptanceRun(policy, sourceSha, run);
  for (const mutate of [r => { r.head_repository.full_name = 'fork/repo'; }, r => { r.path = '.github/workflows/other.yml'; }, r => { r.head_sha = 'c'.repeat(40); }, r => { r.head_branch = 'feature'; }, r => { r.conclusion = 'failure'; }]) {
    const value = structuredClone(run); mutate(value); assert.throws(() => assertAcceptanceRun(policy, sourceSha, value));
  }
});
