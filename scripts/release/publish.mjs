import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { assertReleaseReady } from './policy.mjs';
import { readReleaseEvidence, releaseSourceDigest, releaseSourceState } from './evidence.mjs';
import { verifyReleaseArtifacts } from './artifacts.mjs';
import { readReleaseArchive } from './runtime.mjs';
import { releaseTarget } from './channels.mjs';
import { assertVersionsAbsent } from './registry.mjs';

assert.equal(process.env.GITHUB_ACTIONS, 'true', 'Local publishing is prohibited');
const root = resolve(import.meta.dirname, '../..');
const policy = JSON.parse(await readFile(resolve(root, 'release-policy.json'), 'utf8'));
assert.equal(process.env.GITHUB_REF, policy.allowedRef);
assert.equal(process.env.GITHUB_REPOSITORY?.toLowerCase(), policy.repository.toLowerCase());
const packages = await Promise.all(policy.packages.map(item => readFile(resolve(root, item.directory, 'package.json'), 'utf8').then(JSON.parse)));
const { channel, selection, tag } = releaseTarget();
assertReleaseReady(policy, packages, channel, selection);
assert.match(process.env.GITHUB_SHA ?? '', /^[a-f0-9]{40}$/);
const { sha } = releaseSourceState(root, process.env.GITHUB_SHA);
const acceptance = await readReleaseEvidence(root, sha, await releaseSourceDigest(root), channel, selection);
const directory = resolve(root, 'output/release');
const manifest = JSON.parse(await readFile(resolve(directory, 'manifest.json'), 'utf8'));
assert.match(process.env.ACCEPTANCE_RUN_ID ?? '', /^[1-9]\d*$/);
assert.equal(manifest.acceptanceRunId, process.env.ACCEPTANCE_RUN_ID, 'Dry-run used a different acceptance run');
await verifyReleaseArtifacts(manifest, { policy, packages, channel, selection, sourceSha: sha, evidenceDigest: acceptance.digest, readArchive: file => readReleaseArchive(directory, file) });
assertVersionsAbsent(manifest.artifacts);
for (const artifact of manifest.artifacts) {
  execFileSync('npm', ['publish', resolve(directory, artifact.file), '--ignore-scripts', '--registry=https://npm.pkg.github.com', '--tag', tag], { stdio: 'inherit', windowsHide: true });
}
