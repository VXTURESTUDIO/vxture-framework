import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstat, readFile, readdir, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { RELEASE_ACCEPTANCE } from './matrix.mjs';
import { releaseProfile } from './channels.mjs';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const within = (root, file) => { const path = relative(root, file); return path && !path.startsWith('..') && !isAbsolute(path); };
const sourcePaths = ['packages', 'scripts', 'tests', 'tools/dev-showcase/src', 'examples/vxtpl-integration', 'examples/developer-site/app', '.github/workflows', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'tsconfig.json', 'tsconfig.base.json', 'release-policy.json', 'release-candidate.json', 'release-ai-candidate.json', 'framework-boundaries.json', 'vitest.config.mts'];

/** No fixed test count: bind all current implementation/checker inputs, including new files. */
export async function releaseSourceDigest(root) {
  const inputs = [];
  async function walk(path) {
    const info = await lstat(path);
    assert.ok(!info.isSymbolicLink(), 'Release source cannot use filesystem links');
    if (info.isDirectory()) {
      for (const name of (await readdir(path)).sort()) {
        if (['node_modules', 'dist', '.next', 'output', '.git'].includes(name) || name.endsWith('.tsbuildinfo')) continue;
        await walk(resolve(path, name));
      }
    } else {
      const bytes = await readFile(path), content = bytes.includes(0) ? bytes : bytes.toString('utf8').replaceAll('\r\n', '\n');
      inputs.push([relative(root, path).replaceAll('\\', '/'), digest(content)]);
    }
  }
  for (const name of sourcePaths) await walk(resolve(root, name));
  return digest(JSON.stringify(inputs));
}

export function releaseSourceState(root, expectedSha) {
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true }).trim();
  const sha = git(['rev-parse', 'HEAD']), dirty = git(['status', '--porcelain', '--untracked-files=normal']) !== '';
  assert.match(sha, /^[a-f0-9]{40}$/);
  if (expectedSha !== undefined) {
    assert.match(expectedSha, /^[a-f0-9]{40}$/, 'A full release source SHA is required');
    assert.equal(sha, expectedSha, 'Checkout differs from release source');
    assert.equal(dirty, false, 'Uncommitted files cannot be approved release inputs');
  }
  return { sha, dirty };
}

/** Evidence verifies contents and identity; GitHub protections separately verify human authority. */
export async function verifyReleaseEvidence(record, { root, sourceSha, sourceDigest, channel = 'stable', selection = 'all', read = readFile, canonical = realpath }) {
  const profile = releaseProfile(channel, selection);
  assert.equal(record.schemaVersion, 1, 'Unsupported release evidence schema');
  assert.equal(record.sourceSha, sourceSha, 'Acceptance evidence belongs to another commit');
  assert.equal(record.sourceDigest, sourceDigest, 'Acceptance inputs are stale');
  assert.equal(record.channel ?? 'stable', channel, 'Acceptance channel differs from dispatch');
  assert.equal(record.selection ?? 'all', selection, 'Acceptance package selection differs from dispatch');
  assert.deepEqual(record.deferredAcceptance ?? [], [...profile.deferred], 'Deferred stable acceptance must be explicit and exact');
  assert.deepEqual(Object.keys(record.acceptance ?? {}).sort(), [...profile.acceptance].sort(), 'Acceptance evidence categories are incomplete');
  const resolvedRoot = await canonical(resolve(root, 'output/release/acceptance')), files = new Set();
  for (const category of profile.acceptance) {
    const result = record.acceptance[category];
    assert.equal(result.status, 'passed', `Acceptance is not complete: ${category}`);
    assert.ok(Array.isArray(result.artifacts) && result.artifacts.length > 0, `Acceptance artifacts are missing: ${category}`);
    for (const item of result.artifacts) {
      assert.ok(typeof item.path === 'string' && /^output\/release\/acceptance\/[a-zA-Z0-9_./-]+$/.test(item.path) && !item.path.split('/').includes('..'), 'Acceptance artifact path is outside its evidence directory');
      assert.match(item.sha256, /^[a-f0-9]{64}$/, 'Acceptance digest is invalid');
      assert.ok(!files.has(item.path), 'Acceptance categories cannot borrow the same artifact'); files.add(item.path);
      const file = resolve(root, item.path);
      assert.ok(within(resolvedRoot, await canonical(file)), 'Acceptance artifact link escapes evidence directory');
      assert.equal(digest(await read(file)), item.sha256, `Acceptance artifact changed: ${item.path}`);
    }
  }
  return digest(JSON.stringify(record));
}

export async function readReleaseEvidence(root, sourceSha, sourceDigest, channel = 'stable', selection = 'all') {
  const file = resolve(root, 'output/release/acceptance.json');
  assert.equal(dirname(await realpath(file)), await realpath(resolve(root, 'output/release')), 'Acceptance index escapes release directory');
  const record = JSON.parse(await readFile(file, 'utf8'));
  return { record, digest: await verifyReleaseEvidence(record, { root, sourceSha, sourceDigest, channel, selection }) };
}
