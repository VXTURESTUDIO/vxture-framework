import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { digest } from './evidence.mjs';

const names = ['@vxturestudio/ai-framework', '@vxturestudio/ai-framework-server'];

export async function readAiCandidatePackages(root, evidence, sourceSha) {
  assert.equal(evidence.frameworkSha, sourceSha);
  assert.match(evidence.productSha, /^[a-f0-9]{40}$/);
  assert.equal(evidence.result.scope, 'synthetic-postgres-not-production');
  assert.equal(evidence.result.passed, true);
  assert.deepEqual(evidence.result.typecheck, { strict: true, skipLibCheck: false, sourceAliases: false });
  const checks = evidence.result.checks;
  assert.ok(checks.length >= 5 && checks.every(check => check.passed === true));
  const packages = evidence.result.packages;
  assert.deepEqual(packages.map(item => item.name), names);
  assert.equal(packages[0].version, packages[1].version);
  for (const item of packages) {
    assert.match(item.version, /^\d+\.\d+\.\d+-rc\.\d+$/);
    assert.equal(item.file, item.name.slice(1).replace('/', '-') + '-' + item.version + '.tgz');
    assert.match(item.sha256, /^[a-f0-9]{64}$/);
    const bytes = await readFile(resolve(root, 'output/release/accepted-packages', item.file));
    assert.equal(digest(bytes), item.sha256, 'Accepted AI archive changed');
  }
  return packages;
}

export async function stageAcceptedAiPackages(root, host, archives, sourceSha) {
  const directory = resolve(root, 'output/release/accepted-packages');
  await mkdir(directory, { recursive: true });
  assert.deepEqual(archives.map(item => item.name), names);
  assert.deepEqual(host.result.packages.map(({ name, file, sha256 }) => ({ name, file, sha256 })),
    archives.map(({ name, path, sha256 }) => ({ name, file: basename(path), sha256 })));
  for (const { path } of archives) await copyFile(path, resolve(directory, basename(path)));
  await readAiCandidatePackages(root, host, sourceSha);
}
