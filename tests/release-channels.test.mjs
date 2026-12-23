import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { releaseProfile, assertChannelVersion, RC_ACCEPTANCE, RC_DEFERRED } from '../scripts/release/channels.mjs';
import { assertReleaseReady, assertAcceptanceRun, assertFrameworkDryRun, assertPrivateAppRcPreparation, assertPrivateAiRcPreparation, assertPrivateStablePreparation } from '../scripts/release/policy.mjs';
import { verifyReleaseEvidence, digest } from '../scripts/release/evidence.mjs';
import { verifyReleaseArtifacts } from '../scripts/release/artifacts.mjs';
import { resolve } from 'node:path';

const policy = JSON.parse(await readFile('release-policy.json', 'utf8'));
const packages = await Promise.all(policy.packages.map(item => readFile(item.directory + '/package.json', 'utf8').then(JSON.parse)));
const rcPackages = packages.map(pkg => ({ ...pkg, private: false, version: '1.0.0-rc.0' }));
const ready = { ...policy, prerelease: { stage: 'ready', readiness: Object.fromEntries(RC_ACCEPTANCE.map(key => [key, true])) } };
test('App RC can validate while AI packages remain private bootstrap; stable remains blocked', () => {
  const appOnly = rcPackages.map((pkg, index) => index < 2 ? pkg : { ...pkg, private: true, version: '0.0.0' });
  assertReleaseReady(ready, appOnly, 'rc', 'app');
  assert.throws(() => assertReleaseReady(ready, appOnly, 'rc', 'all'), /Private bootstrap/);
  assert.throws(() => assertReleaseReady({ ...ready, stage: 'planned' }, rcPackages, 'stable', 'app'), /not approved/);
  for (const key of RC_ACCEPTANCE) assert.throws(() => assertReleaseReady({ ...ready, prerelease: { ...ready.prerelease, readiness: { ...ready.prerelease.readiness, [key]: false } } }, rcPackages, 'rc', 'app'));
});

test('packing an AI RC pair does not change release readiness', () => {
  assert.deepEqual(assertReleaseReady(ready, rcPackages, 'rc', 'ai').map(item => item.name),
    ['@vxturestudio/ai-framework', '@vxturestudio/ai-framework-server']);
  assert.throws(() => assertReleaseReady(policy, rcPackages, 'rc', 'ai'), /not approved/);
});
test('only the dedicated read-only main job can prepare a planned App RC', () => {
  const env = {
    GITHUB_ACTIONS: 'true',
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_WORKFLOW_REF: policy.repository + '/.github/workflows/prepare-app-rc.yml@refs/heads/main',
    GITHUB_JOB: 'prepare-app-rc',
  };
  const planned = { ...policy, prerelease: { ...policy.prerelease, stage: 'planned' } };
  assert.deepEqual(assertPrivateAppRcPreparation(planned, rcPackages, 'rc', 'app', env).map(item => item.name),
    rcPackages.slice(0, 2).map(item => item.name));
  assert.throws(() => assertReleaseReady(planned, rcPackages, 'rc', 'app'), /not approved/);
  assert.throws(() => assertPrivateAppRcPreparation(policy, rcPackages, 'stable', 'app', env), /RC channel/);
  assert.throws(() => assertPrivateAppRcPreparation(policy, rcPackages, 'rc', 'all', env), /App package pair/);
  assert.throws(() => assertPrivateAppRcPreparation(policy, rcPackages, 'rc', 'app', {}));
  assert.throws(() => assertPrivateAppRcPreparation(policy, rcPackages, 'rc', 'app',
    { ...env, GITHUB_WORKFLOW_REF: env.GITHUB_WORKFLOW_REF.replace('prepare-app-rc.yml', 'release.yml') }), /dedicated main workflow/);
  const bootstrap = rcPackages.map((pkg, index) => index === 0 ? { ...pkg, private: true } : pkg);
  assert.throws(() => assertPrivateAppRcPreparation(policy, bootstrap, 'rc', 'app', env), /Private bootstrap/);
});
test('AI RC preparation requires its dedicated private-main workflow and pair', () => {
  const app = {
    GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main',
    GITHUB_WORKFLOW_REF: policy.repository + '/.github/workflows/prepare-app-rc.yml@refs/heads/main',
    GITHUB_JOB: 'prepare-app-rc',
  };
  const ai = { ...app, GITHUB_JOB: 'prepare-ai-rc', GITHUB_WORKFLOW_REF: app.GITHUB_WORKFLOW_REF.replace('-app-', '-ai-') };
  assert.deepEqual(assertPrivateAiRcPreparation(policy, rcPackages, 'rc', 'ai', ai).map(item => item.name),
    packages.slice(2).map(item => item.name));
  assert.throws(() => assertPrivateAiRcPreparation(policy, packages, 'rc', 'ai', app), /dedicated main workflow/);
  assert.throws(() => assertPrivateAiRcPreparation(policy, packages, 'rc', 'app', ai), /AI package pair/);
  assert.throws(() => assertPrivateAppRcPreparation(policy, packages, 'rc', 'app', ai), /dedicated main workflow/);
});
test('private stable preparation retains readiness and dedicated workflow requirements', () => {
  const env = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main',
    GITHUB_WORKFLOW_REF: policy.repository + '/.github/workflows/prepare-stable.yml@refs/heads/main', GITHUB_JOB: 'prepare-stable' };
  const planned = { ...policy, stage: 'planned' };
  const stablePackages = packages.map(pkg => ({ ...pkg, private: false, version: '1.0.0' }));
  assert.throws(() => assertPrivateStablePreparation(planned, stablePackages, 'stable', 'all', env), /not approved/);
  const stableReady = { ...planned, stage: 'ready', readiness: Object.fromEntries(releaseProfile().acceptance.map(key => [key, true])) };
  assert.equal(assertPrivateStablePreparation(stableReady, stablePackages, 'stable', 'all', env).length, 4);
  assert.throws(() => assertPrivateStablePreparation(stableReady, rcPackages, 'stable', 'all', env));
  assert.throws(() => assertPrivateStablePreparation(stableReady, stablePackages, 'stable', 'all', { ...env, GITHUB_JOB: 'prepare-app-rc' }));
  assert.throws(() => assertPrivateStablePreparation({ ...stableReady, readiness: { ...stableReady.readiness, vxtplAcceptance: false } }, stablePackages, 'stable', 'all', env));
});
test('RC and stable versions cannot borrow tags or malformed SemVer', () => {
  assertChannelVersion('1.0.0-rc.0', 'rc'); assertChannelVersion('1.0.0', 'stable');
  for (const value of ['1.0.0', '1.0.0-beta.1', '1.0.0-rc.01', '01.0.0-rc.1', '0.0.0', '1.0.0-rc']) assert.throws(() => assertChannelVersion(value, 'rc'));
  assert.throws(() => assertChannelVersion('1.0.0-rc.0', 'stable')); assert.throws(() => releaseProfile('other'));
  assert.equal(releaseProfile('rc').tag, 'rc'); assert.equal(releaseProfile('stable').tag, 'latest');
  assert.deepEqual(releaseProfile('stable').deferred, ['realPlatformAcceptance']);
  assert.ok(releaseProfile('stable').acceptance.includes('vxtplAcceptance'));
  assert.ok(releaseProfile('stable').acceptance.includes('userVisualAcceptance'));
});
test('RC evidence declares deferred acceptance and cannot be reused as stable or a different pair', async () => {
  const root = resolve('output/fixture-only'), sourceSha = 'a'.repeat(40), sourceDigest = 'b'.repeat(64), content = Buffer.from('synthetic-check');
  const record = { schemaVersion: 1, channel: 'rc', selection: 'app', sourceSha, sourceDigest, deferredAcceptance: [...RC_DEFERRED], acceptance: Object.fromEntries(RC_ACCEPTANCE.map(key => [key, { status: 'passed', artifacts: [{ path: 'output/release/acceptance/' + key + '.json', sha256: digest(content) }] }])) };
  const options = { root, sourceSha, sourceDigest, channel: 'rc', selection: 'app', read: async () => content, canonical: async path => path };
  await verifyReleaseEvidence(record, options);
  await assert.rejects(verifyReleaseEvidence(record, { ...options, channel: 'stable' }));
  await assert.rejects(verifyReleaseEvidence(record, { ...options, selection: 'ai' }));
  await assert.rejects(verifyReleaseEvidence({ ...record, deferredAcceptance: [] }, options));
  const missing = structuredClone(record); delete missing.acceptance.candidateHostAcceptance; await assert.rejects(verifyReleaseEvidence(missing, options));
});
test('RC acceptance workflow cannot stand in for stable main acceptance', () => {
  const run = { repository: { full_name: policy.repository }, head_repository: { full_name: policy.repository }, head_sha: 'a'.repeat(40), head_branch: 'main', path: '.github/workflows/rc-validation.yml', status: 'completed', conclusion: 'success' };
  assertAcceptanceRun(policy, run.head_sha, run, 'rc', 'app');
  assert.throws(() => assertAcceptanceRun(policy, run.head_sha, run, 'stable', 'app'));
});
test('artifact verifier requires channel from trusted dispatch and refuses RC under stable default', async () => {
  const record = { schemaVersion: 1, channel: 'rc', selection: 'app', sourceSha: 'a'.repeat(40), acceptanceDigest: 'b'.repeat(64), artifacts: [] };
  await assert.rejects(verifyReleaseArtifacts(record, { policy, packages: rcPackages, selection: 'app', sourceSha: record.sourceSha, evidenceDigest: record.acceptanceDigest, readArchive: async () => { throw Error(); } }), /channel/);
});
test('RC workflow pins actual product source and release keeps protection checks on both approval boundaries', async () => {
  const release = await readFile('.github/workflows/release.yml', 'utf8'), rc = await readFile('.github/workflows/rc-validation.yml', 'utf8');
  assert.ok(release.includes('FRAMEWORK_RELEASE_CHANNEL: ${{ inputs.channel }}'));
  assert.ok(release.includes('environment: package-release'));
  assert.equal((release.match(/node scripts\/release\/preflight\.mjs/g) ?? []).length, 2);
  assert.ok(release.includes('framework-release-acceptance-${{ inputs.channel }}-${{ inputs.packages }}-${{ github.sha }}'));
  const protectedMain = "if: github.ref == 'refs/heads/main' && github.ref_protected";
  assert.equal(release.split(protectedMain).length - 1, 2);
  assert.ok(rc.includes("if: github.ref == 'refs/heads/main' && (github.ref_protected || (github.event.repository.private && (inputs.packages == 'app' || inputs.packages == 'ai')))"));
  assert.ok(rc.includes('ref: refs/heads/main') && rc.includes('git rev-list --first-parent HEAD'));
  assert.ok(rc.includes('git checkout --detach "$VXTPL_CANDIDATE_SHA"'));
  assert.match(rc, /- name: Exact current RC engineering and actual product candidate\r?\n(?:\s+(?:env|NODE_AUTH_TOKEN):[^\r\n]*\r?\n)+\s+run: pnpm release:validate-rc/);
  assert.ok(!rc.includes('packages: write') && !rc.includes('pull_request_target'));
});

test('private App RC preparation has read permissions and uses the same evidence guard before and after packing', async () => {
  const workflow = await readFile('.github/workflows/prepare-app-rc.yml', 'utf8');
  assert.ok(workflow.includes("if: github.ref == 'refs/heads/main' && github.event.repository.private"));
  assert.ok(!workflow.includes('packages: write') && !workflow.includes('environment:'));
  const guard = 'run: node scripts/release/verify-app-rc-preparation.mjs';
  assert.equal(workflow.split(guard).length - 1, 2);
  const pack = workflow.indexOf('run: pnpm release:prepare --private-app-rc');
  assert.ok(pack > workflow.indexOf(guard) && pack < workflow.lastIndexOf(guard));
  assert.ok(workflow.includes('fw-app-rc-${{ github.sha }}'));
  assert.ok(workflow.includes('EXPECTED_ACCEPTANCE_RUN_ATTEMPT: ${{ inputs.acceptance_run_attempt }}'));
});

test('publication accepts a successful dry-run on the same main commit only', () => {
  const sha = 'a'.repeat(40);
  const run = { repository: { full_name: policy.repository }, head_repository: { full_name: policy.repository },
    head_sha: sha, head_branch: 'main', path: '.github/workflows/release.yml',
    event: 'workflow_dispatch', status: 'completed', conclusion: 'success' };
  const jobs = { total_count: 2, jobs: [{ name: 'prepare', conclusion: 'success' }, { name: 'publish', conclusion: 'skipped' }] };
  assertFrameworkDryRun(policy, sha, run, jobs);
  assert.throws(() => assertFrameworkDryRun(policy, 'b'.repeat(40), run, jobs));
  assert.throws(() => assertFrameworkDryRun(policy, sha, { ...run, event: 'push' }, jobs));
  assert.throws(() => assertFrameworkDryRun(policy, sha, run, { ...jobs, jobs: [{ name: 'prepare', conclusion: 'skipped' }, { name: 'publish', conclusion: 'success' }] }));
});
