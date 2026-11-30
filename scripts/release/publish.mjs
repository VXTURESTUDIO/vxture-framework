import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { assertReleaseReady } from './policy.mjs';

assert.equal(process.env.GITHUB_ACTIONS, 'true', 'Local publishing is prohibited');
const policy = JSON.parse(await readFile('release-policy.json', 'utf8'));
assert.equal(process.env.GITHUB_REF, policy.allowedRef);
assert.equal(process.env.GITHUB_REPOSITORY?.toLowerCase(), policy.repository.toLowerCase());
const packages = await Promise.all(policy.packages.map(item => readFile(`${item.directory}/package.json`, 'utf8').then(JSON.parse)));
assertReleaseReady(policy, packages);
const directory = resolve('output/release');
const manifest = JSON.parse(await readFile(resolve(directory, 'manifest.json'), 'utf8'));
assert.equal(manifest.sourceSha, process.env.GITHUB_SHA, 'Artifact SHA differs from approved source');
assert.equal(manifest.artifacts.length, packages.length);
for (const [index, artifact] of manifest.artifacts.entries()) {
  assert.equal(artifact.name, packages[index].name);
  assert.equal(artifact.version, packages[index].version);
  const file = resolve(directory, artifact.file);
  assert.equal(dirname(file), directory, 'Artifact must remain in release directory');
  assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'), artifact.sha256, 'Artifact integrity failed');
}
for (const artifact of manifest.artifacts) {
  const prerelease = artifact.version.split('-')[1];
  const tag = prerelease ? prerelease.split('.')[0] : 'latest';
  execFileSync('npm', ['publish', resolve(directory, artifact.file), '--ignore-scripts', '--registry=https://npm.pkg.github.com', '--tag', tag], { stdio: 'inherit' });
}
