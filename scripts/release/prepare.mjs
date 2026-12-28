import assert from 'node:assert/strict';
import { copyFile, readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { assertPrivateAiRcPreparation, assertPrivateAppRcPreparation, assertPrivateStablePreparation, assertReleaseReady } from './policy.mjs';
import { digest, readReleaseEvidence, releaseSourceDigest, releaseSourceState } from './evidence.mjs';
import { verifyReleaseArtifacts } from './artifacts.mjs';
import { readReleaseArchive, runPnpm } from './runtime.mjs';
import { releaseTarget } from './channels.mjs';
import { readAiCandidatePackages } from './vt05-ai-candidate.mjs';

const root = resolve(import.meta.dirname, '../..');
const policy = JSON.parse(await readFile(resolve(root, 'release-policy.json'), 'utf8'));
const packages = await Promise.all(policy.packages.map(item => readFile(resolve(root, item.directory, 'package.json'), 'utf8').then(JSON.parse)));
const { channel, selection } = releaseTarget();
const args = process.argv.slice(2);
const mode = args[0];
assert.ok(args.length === 0 || args.length === 1 && ['--private-app-rc', '--private-ai-rc', '--private-stable', '--public-stable-check'].includes(mode), 'Unknown preparation option');
const prepare = mode === '--private-app-rc' ? assertPrivateAppRcPreparation
  : mode === '--private-ai-rc' ? assertPrivateAiRcPreparation : assertReleaseReady;
const publicStable = mode === '--public-stable-check';
const selected = mode === '--private-stable' || publicStable
  ? assertPrivateStablePreparation(policy, packages, channel, selection, process.env)
  : prepare(policy, packages, channel, selection, process.env);
assert.match(process.env.GITHUB_SHA ?? '', /^[a-f0-9]{40}$/, 'An exact reviewed source SHA is required');
const { sha } = releaseSourceState(root, process.env.GITHUB_SHA);
const sourceDigest = await releaseSourceDigest(root);
if (publicStable) {
  assert.equal(policy.visibility, 'public');
  assert.equal(policy.packageVisibility, 'private');
  assert.equal(process.env.GITHUB_REF_PROTECTED, 'true');
}
const acceptance = publicStable ? null : await readReleaseEvidence(root, sha, sourceDigest, channel, selection);
const acceptanceRunId = process.env.ACCEPTANCE_RUN_ID ?? '';
assert.match(acceptanceRunId, /^[1-9]\d*$/, 'An exact acceptance run is required');
const manifest = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const validation = ['build', 'test:packed', 'test:isolation', 'test:browser-boundary', 'test:next-consumer',
  ...(selection !== 'app' ? ['test:ai-contracts', 'test:ai-ui', 'test:ai-server', 'test:vxtpl-candidate'] : []), ...(publicStable ? [] : ['check:evidence'])];
for (const key of validation) assert.ok(manifest.scripts[key], `Required implementation check is missing: ${key}`);
for (const key of validation) runPnpm(['run', key], root);
releaseSourceState(root, sha);
assert.equal(await releaseSourceDigest(root), sourceDigest, 'Validation changed release inputs');
const output = resolve(root, 'output/release');
await mkdir(output, { recursive: true });
if (publicStable) {
  await writeFile(resolve(output, 'source-proof.json'), JSON.stringify({
    schemaVersion: 1, sourceSha: sha, sourceDigest, acceptanceRunId,
  }, null, 2) + '\n');
  console.log('Public source verification completed. The workflow artifact contains only source metadata.');
  process.exit(0);
}
assert.equal((await readReleaseEvidence(root, sha, sourceDigest, channel, selection)).digest, acceptance.digest, 'Acceptance changed during validation');
const acceptedAi = new Map();
if (channel === 'rc' && selection !== 'app') {
  const hostPath = 'output/release/acceptance/candidate-host-ai.json';
  assert.ok(acceptance.record.acceptance.candidateHostAcceptance.artifacts.some(item => item.path === hostPath));
  const evidence = JSON.parse(await readFile(resolve(root, hostPath), 'utf8'));
  for (const item of await readAiCandidatePackages(root, evidence, sha)) acceptedAi.set(item.name, item);
}
const artifacts = [];
for (const item of selected) {
  const source = packages.find(pkg => pkg.name === item.name), file = item.name.replace('@', '').replace('/', '-') + '-' + source.version + '.tgz';
  const accepted = acceptedAi.get(item.name);
  if (accepted) {
    assert.equal(accepted.version, source.version);
    assert.equal(accepted.file, file);
    await copyFile(resolve(output, 'accepted-packages', file), resolve(output, file));
  } else if (mode === '--private-stable') {
    await copyFile(resolve(output, 'accepted-packages', file), resolve(output, file));
  } else {
    runPnpm(['--config.ignore-scripts=true', 'pack', '--json', '--out', resolve(output, file)], resolve(root, item.directory));
  }
  const { bytes } = await readReleaseArchive(output, file);
  if (accepted) assert.equal(digest(bytes), accepted.sha256, 'AI tarball differs from the one accepted by vxtpl');
  artifacts.push({ name: item.name, version: source.version, file, sha256: digest(bytes) });
}
const record = { schemaVersion: 1, sourceSha: sha, channel, selection, acceptanceRunId, acceptanceDigest: acceptance.digest, artifacts };
if (mode === '--private-stable') {
  const consumerPath = 'output/release/acceptance/stable-consumer.json';
  assert.ok(acceptance.record.acceptance.packedConsumers.artifacts.some(item => item.path === consumerPath));
  const consumer = JSON.parse(await readFile(resolve(root, consumerPath), 'utf8'));
  assert.equal(consumer.frameworkSha, sha);
  assert.equal(consumer.passed, true);
  assert.match(consumer.productSha ?? '', /^[a-f0-9]{40}$/);
  assert.equal(consumer.designSystem, packages[0].peerDependencies['@vxture/design-system']);
  assert.equal(consumer.designSystem, packages[2].peerDependencies['@vxture/design-system']);
  assert.deepEqual(consumer.packages, artifacts, 'Accepted stable tarballs differ from release bytes');
}
await verifyReleaseArtifacts(record, { policy, packages, channel, selection, sourceSha: sha, evidenceDigest: acceptance.digest, readArchive: file => readReleaseArchive(output, file) });
await writeFile(resolve(output, 'manifest.json'), JSON.stringify(record, null, 2) + '\n');
console.log('Validated selected App/AI tarballs prepared; no package was published.');
