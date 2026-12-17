import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { releaseProfile } from './channels.mjs';
import { digest, releaseSourceDigest, releaseSourceState, verifyReleaseEvidence } from './evidence.mjs';
import { runPnpm } from './runtime.mjs';

const root = resolve(import.meta.dirname, '../..'), profile = releaseProfile('rc', process.env.FRAMEWORK_RELEASE_PACKAGES ?? 'app');
const { sha } = releaseSourceState(root, process.env.GITHUB_SHA), sourceDigest = await releaseSourceDigest(root);
const product = process.env.VXTPL_CANDIDATE_ROOT, productSha = process.env.VXTPL_CANDIDATE_SHA;
assert.ok(product && /^[a-f0-9]{40}$/.test(productSha ?? ''), 'An explicit exact vxtpl candidate checkout is required');
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: product, encoding: 'utf8' }).trim(), productSha, 'Product candidate SHA differs');
assert.equal(execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], { cwd: product, encoding: 'utf8' }).trim(), '', 'Product candidate must be clean');
const output = resolve(root, 'output/release/acceptance'); await mkdir(output, { recursive: true });
const acceptance = {};
const groups = {
  frameworkImplementation: ['check', 'test', 'test:react', ...(profile.selection !== 'app' ? ['test:ai-contracts', 'test:ai-ui', 'test:ai-server'] : [])],
  packedConsumers: ['test:packed'], productIsolation: ['test:isolation'], browserServerBoundary: ['test:browser-boundary', 'test:next-consumer'],
};
for (const [category, checks] of Object.entries(groups)) {
  const results = [];
  for (const check of checks) {
    const text = runPnpm(['run', check], root), file = category + '-' + check.replaceAll(':', '-') + '.log';
    await writeFile(resolve(output, file), text); results.push({ check, log: file, sha256: digest(text) });
  }
  const file = 'output/release/acceptance/' + category + '.json', bytes = JSON.stringify({ sourceSha: sha, channel: 'rc', selection: profile.selection, checks: results });
  await writeFile(resolve(root, file), bytes); acceptance[category] = { status: 'passed', artifacts: [{ path: file, sha256: digest(bytes) }, ...results.map(item => ({ path: 'output/release/acceptance/' + item.log, sha256: item.sha256 }))] };
}
// Test the actual product adapter against an installed tarball consumer, never the FW workspace.
const packed = JSON.parse(await readFile(resolve(root, 'output/pf01/packed.json'), 'utf8'));
const hostOutput = await mkdtemp(resolve(root, 'output/rc-product-'));
const result = spawnSync(process.execPath, [resolve(product, 'scripts/framework-migration/verify-vt02.mjs')], { cwd: product, encoding: 'utf8', windowsHide: true, timeout: 180000,
  env: { ...process.env, FW_INSTALLED_CONSUMER: packed.consumer, VT02_OUTPUT: hostOutput } });
const hostLogPath = 'output/release/acceptance/candidate-host.log';
const hostLog = (result.stdout ?? '') + (result.stderr ?? '');
await writeFile(resolve(root, hostLogPath), hostLog);
assert.equal(result.status, 0, 'Actual product candidate validation failed');
releaseSourceState(product, productSha);
const host = JSON.parse(await readFile(resolve(hostOutput, 'candidate.json'), 'utf8'));
assert.equal(host.passed, true); assert.equal(host.typecheck?.sourceAliases, false); assert.ok(host.checks?.length > 0 && host.checks.every(check => check.passed === true));
const hostBytes = JSON.stringify({ productSha, frameworkSha: sha, scope: 'synthetic-host-not-production', result: host });
const hostPath = 'output/release/acceptance/candidate-host.json'; await writeFile(resolve(root, hostPath), hostBytes);
acceptance.candidateHostAcceptance = {
  status: 'passed',
  artifacts: [{ path: hostPath, sha256: digest(hostBytes) }, { path: hostLogPath, sha256: digest(hostLog) }],
};
releaseSourceState(root, sha); assert.equal(await releaseSourceDigest(root), sourceDigest, 'Validation changed source inputs');
const record = { schemaVersion: 1, channel: 'rc', selection: profile.selection, sourceSha: sha, sourceDigest, deferredAcceptance: [...profile.deferred], acceptance };
await verifyReleaseEvidence(record, { root, sourceSha: sha, sourceDigest, channel: 'rc', selection: profile.selection });
await writeFile(resolve(root, 'output/release/acceptance.json'), JSON.stringify(record, null, 2) + '\n');
console.log('RC engineering and pinned product candidate evidence prepared; stable acceptance remains deferred, no approval or publication.');
