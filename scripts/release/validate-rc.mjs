import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { releaseProfile } from './channels.mjs';
import { digest, releaseSourceDigest, releaseSourceState, verifyReleaseEvidence } from './evidence.mjs';
import { runPnpm } from './runtime.mjs';
import { installConsumer } from '../pf01/helpers.mjs';
import { stageAcceptedAiPackages } from './vt05-ai-candidate.mjs';

const root = resolve(import.meta.dirname, '../..'), profile = releaseProfile('rc', process.env.FRAMEWORK_RELEASE_PACKAGES ?? 'app');
const { sha } = releaseSourceState(root, process.env.GITHUB_SHA), sourceDigest = await releaseSourceDigest(root);
const product = process.env.VXTPL_CANDIDATE_ROOT, productSha = process.env.VXTPL_CANDIDATE_SHA;
assert.ok(product && /^[a-f0-9]{40}$/.test(productSha ?? ''), 'An explicit exact vxtpl candidate checkout is required');
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: product, encoding: 'utf8' }).trim(), productSha, 'Product candidate SHA differs');
assert.equal(execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], { cwd: product, encoding: 'utf8' }).trim(), '', 'Product candidate must be clean');
if (profile.selection !== 'app') assert.ok(process.env.VT05_POSTGRES_FIXTURE_URL, 'AI RC validation requires an isolated PostgreSQL fixture');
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
// Validate the actual product against freshly installed tarballs for each selected pair.
const hostArtifacts = [];
for (const selection of profile.selection === 'all' ? ['app', 'ai'] : [profile.selection]) {
  const hostOutput = await mkdtemp(resolve(root, 'output/rc-product-'));
  let hostEnvironment, script;
  let archives;
  if (selection === 'app') {
    const packed = JSON.parse(await readFile(resolve(root, 'output/pf01/packed.json'), 'utf8'));
    hostEnvironment = { FW_INSTALLED_CONSUMER: packed.consumer, VT02_OUTPUT: hostOutput };
    script = 'verify-vt02.mjs';
  } else {
    const report = JSON.parse(await readFile(resolve(root, 'output/af05/report.json'), 'utf8'));
    assert.equal(report.passed, true);
    archives = report.artifacts;
    for (const item of archives) assert.equal(digest(await readFile(item.path)), item.sha256);
    hostEnvironment = { FW_INSTALLED_AI_CONSUMER: await installConsumer(archives), VT05_OUTPUT: hostOutput };
    script = 'verify-vt05-postgres.mjs';
  }
  const result = spawnSync(process.execPath, [resolve(product, 'scripts/framework-migration', script)], {
    cwd: product, encoding: 'utf8', windowsHide: true, timeout: 180000, env: { ...process.env, ...hostEnvironment },
  });
  // Retain the existing App evidence path for historical control requests.
  const prefix = 'output/release/acceptance/candidate-host' + (selection === 'ai' ? '-ai' : '');
  const log = (result.stdout ?? '') + (result.stderr ?? '');
  await writeFile(resolve(root, prefix + '.log'), log);
  assert.equal(result.status, 0, 'Actual product candidate validation failed for ' + selection);
  releaseSourceState(product, productSha);
  const host = JSON.parse(await readFile(resolve(hostOutput, 'candidate.json'), 'utf8'));
  assert.equal(host.passed, true);
  assert.equal(host.typecheck?.sourceAliases, false);
  assert.ok(host.checks?.length > 0 && host.checks.every(check => check.passed === true));
  const evidence = { productSha, frameworkSha: sha, scope: 'synthetic-host-not-production', result: host };
  if (archives) await stageAcceptedAiPackages(root, evidence, archives, sha);
  const bytes = JSON.stringify(evidence);
  await writeFile(resolve(root, prefix + '.json'), bytes);
  hostArtifacts.push({ path: prefix + '.json', sha256: digest(bytes) }, { path: prefix + '.log', sha256: digest(log) });
}
acceptance.candidateHostAcceptance = { status: 'passed', artifacts: hostArtifacts };
releaseSourceState(root, sha); assert.equal(await releaseSourceDigest(root), sourceDigest, 'Validation changed source inputs');
const record = { schemaVersion: 1, channel: 'rc', selection: profile.selection, sourceSha: sha, sourceDigest, deferredAcceptance: [...profile.deferred], acceptance };
await verifyReleaseEvidence(record, { root, sourceSha: sha, sourceDigest, channel: 'rc', selection: profile.selection });
await writeFile(resolve(root, 'output/release/acceptance.json'), JSON.stringify(record, null, 2) + '\n');
console.log('RC engineering and pinned product candidate evidence prepared; stable acceptance remains deferred, no approval or publication.');
