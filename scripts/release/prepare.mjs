import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { assertPrivateAppRcPreparation, assertReleaseReady } from './policy.mjs';
import { digest, readReleaseEvidence, releaseSourceDigest, releaseSourceState } from './evidence.mjs';
import { verifyReleaseArtifacts } from './artifacts.mjs';
import { readReleaseArchive, runPnpm } from './runtime.mjs';
import { releaseTarget } from './channels.mjs';

const root = resolve(import.meta.dirname, '../..');
const policy = JSON.parse(await readFile(resolve(root, 'release-policy.json'), 'utf8'));
const packages = await Promise.all(policy.packages.map(item => readFile(resolve(root, item.directory, 'package.json'), 'utf8').then(JSON.parse)));
const { channel, selection } = releaseTarget();
const args = process.argv.slice(2);
if (args.length > 0) assert.deepEqual(args, ['--private-app-rc'], 'Unknown preparation option');
const selected = args.length === 0
  ? assertReleaseReady(policy, packages, channel, selection)
  : assertPrivateAppRcPreparation(policy, packages, channel, selection, process.env);
assert.match(process.env.GITHUB_SHA ?? '', /^[a-f0-9]{40}$/, 'An exact reviewed source SHA is required');
const { sha } = releaseSourceState(root, process.env.GITHUB_SHA);
const sourceDigest = await releaseSourceDigest(root);
const acceptance = await readReleaseEvidence(root, sha, sourceDigest, channel, selection);
const acceptanceRunId = process.env.ACCEPTANCE_RUN_ID ?? '';
assert.match(acceptanceRunId, /^[1-9]\d*$/, 'An exact acceptance run is required');
const manifest = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const validation = ['build', 'test:packed', 'test:isolation', 'test:browser-boundary', 'test:next-consumer',
  ...(selection !== 'app' ? ['test:ai-contracts', 'test:ai-ui', 'test:ai-server', 'test:vxtpl-candidate'] : []), 'check:evidence'];
for (const key of validation) assert.ok(manifest.scripts[key], `Required implementation check is missing: ${key}`);
for (const key of validation) runPnpm(['run', key], root);
releaseSourceState(root, sha);
assert.equal(await releaseSourceDigest(root), sourceDigest, 'Validation changed release inputs');
assert.equal((await readReleaseEvidence(root, sha, sourceDigest, channel, selection)).digest, acceptance.digest, 'Acceptance changed during validation');
const output = resolve(root, 'output/release');
await mkdir(output, { recursive: true });
const artifacts = [];
for (const item of selected) {
  const source = packages.find(pkg => pkg.name === item.name), file = item.name.replace('@', '').replace('/', '-') + '-' + source.version + '.tgz';
  runPnpm(['--config.ignore-scripts=true', 'pack', '--json', '--out', resolve(output, file)], resolve(root, item.directory));
  const { bytes } = await readReleaseArchive(output, file);
  artifacts.push({ name: item.name, version: source.version, file, sha256: digest(bytes) });
}
const record = { schemaVersion: 1, sourceSha: sha, channel, selection, acceptanceRunId, acceptanceDigest: acceptance.digest, artifacts };
await verifyReleaseArtifacts(record, { policy, packages, channel, selection, sourceSha: sha, evidenceDigest: acceptance.digest, readArchive: file => readReleaseArchive(output, file) });
await writeFile(resolve(output, 'manifest.json'), JSON.stringify(record, null, 2) + '\n');
console.log('Validated selected App/AI tarballs prepared; no package was published.');
