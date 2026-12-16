import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, readdir, mkdir, mkdtemp, realpath, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, relative, isAbsolute } from 'node:path';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const output = resolve(root, 'output/pf01');
export function run(file, args, cwd = root, expected = 0, extraEnv = {}) {
  const result = spawnSync(file, args, { cwd, encoding: 'utf8', timeout: 240000, windowsHide: true,
    maxBuffer: 12 * 1024 * 1024, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', ...extraEnv } });
  if (result.error) throw result.error;
  if (expected === 0 && result.status !== 0) throw new Error(`${file} ${args.join(' ')} failed:\n${result.stdout}\n${result.stderr}`);
  if (expected !== 0) assert.notEqual(result.status, 0, 'Negative consumer unexpectedly succeeded');
  return { stdout: result.stdout, stderr: result.stderr, status: result.status };
}
export function pnpm(args, cwd = root) {
  assert.ok(process.env.npm_execpath, 'Run this check via pnpm scripts');
  return run(process.execPath, [process.env.npm_execpath, ...args], cwd);
}
export const digest = value => createHash('sha256').update(value).digest('hex');
export async function write(directory, file, value) {
  await mkdir(resolve(directory, file, '..'), { recursive: true });
  await writeFile(resolve(directory, file), value);
}
export async function buildDigest() {
  const entries = [];
  async function walk(directory) {
    for (const item of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = resolve(directory, item.name);
      if (item.isDirectory()) await walk(path);
      else entries.push([relative(root, path).replaceAll('\\', '/'), digest(await readFile(path))]);
    }
  }
  for (const name of ['framework', 'framework-server', 'ai-framework', 'ai-framework-server']) {
    await walk(resolve(root, 'packages', name, 'dist'));
    if (name === 'framework') await walk(resolve(root, 'packages', name, 'styles'));
    entries.push([name, digest(await readFile(resolve(root, 'packages', name, 'package.json')))]);
    entries.push([`${name}-readme`, digest(await readFile(resolve(root, 'packages', name, 'README.md')))]);
  }
  return digest(JSON.stringify(entries));
}
export async function inputDigest() {
  const entries = [];
  async function walk(directory) {
    for (const item of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (['node_modules', 'dist', '.next'].includes(item.name) || item.name.endsWith('.tsbuildinfo')) continue;
      const path = resolve(directory, item.name);
      if (item.isDirectory()) await walk(path);
      else entries.push([relative(root, path).replaceAll('\\', '/'), digest(await readFile(path))]);
    }
  }
  await walk(resolve(root, 'packages'));
  await walk(resolve(root, 'scripts/pf01'));
  await walk(resolve(root, 'scripts/pf02'));
  await walk(resolve(root, 'scripts/pf03'));
  await walk(resolve(root, 'scripts/pf04'));
  await walk(resolve(root, 'scripts/pf05'));
  await walk(resolve(root, 'scripts/pf06'));
  await walk(resolve(root, 'scripts/pf07'));
  await walk(resolve(root, 'scripts/showcase'));
  await walk(resolve(root, 'scripts/af01'));
  await walk(resolve(root, 'scripts/af02'));
  await walk(resolve(root, 'scripts/af04'));
  await walk(resolve(root, 'scripts/af05'));
  await walk(resolve(root, 'scripts/af06'));
  await walk(resolve(root, 'examples/vxtpl-integration'));
  await walk(resolve(root, 'examples/developer-site/app'));
  await walk(resolve(root, 'tools/dev-showcase/src'));
  for(const name of ['next.config.mjs','postcss.config.mjs','tsconfig.json','public/logo.svg'])entries.push(['showcase/'+name,digest(await readFile(resolve(root,'examples/developer-site',name)))]);
  await walk(resolve(root, 'tests'));
  for (const file of ['package.json', 'pnpm-lock.yaml', 'tsconfig.json', 'tsconfig.base.json',
    'framework-boundaries.json', 'scripts/check-framework-boundaries.mjs',
    'docs/30-design/93-af01-ownership.json', 'docs/30-design/94-af01-figma.json',
    'docs/30-design/99-af04-yucer-sources.json', 'docs/30-design/99-af04-figma.json',
    'scripts/test-packed.mjs', 'scripts/test-browser-boundary.mjs', 'scripts/test-next-consumer.mjs',
    'scripts/check-pf01-evidence.mjs', 'scripts/test-pf01-evidence-negative.mjs', 'scripts/test-gates.mjs',
    'scripts/check-gate-design.mjs', 'scripts/check-gate-evidence.mjs', '.github/workflows/ci.yml']) entries.push([file, digest(await readFile(resolve(root, file)))]);
  return digest(JSON.stringify(entries));
}
export async function getConsumer() {
  const record = JSON.parse(await readFile(resolve(output, 'packed.json'), 'utf8'));
  const inside = relative(await realpath(output), await realpath(record.consumer));
  assert.ok(inside && !inside.startsWith('..') && !isAbsolute(inside), 'Consumer must remain within this task output');
  assert.equal(record.buildDigest, await buildDigest(), 'Packed evidence is stale; run pnpm test:packed');
  assert.equal(record.inputDigest, await inputDigest(), 'Consumer/checker input evidence is stale');
  for (const artifact of record.artifacts) assert.equal(digest(await readFile(artifact.path)), artifact.sha256);
  return record;
}
export async function installConsumer(artifacts, dependencies = {}, { offline = false } = {}) {
  await mkdir(output, { recursive: true });
  const directory = await mkdtemp(resolve(await realpath(output), 'consumer-'));
  const local = Object.fromEntries(artifacts.map(item => [item.name, `file:${item.path.replaceAll('\\', '/')}`]));
  const workspace = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
  await write(directory, 'package.json', JSON.stringify({ private: true, type: 'module',
    dependencies: { ...dependencies, ...local }, pnpm: { overrides: { ...workspace.pnpm.overrides, ...local } } }, null, 2));
  const usesDesignRegistry = Object.keys(dependencies).some(
    name => name.startsWith('@vxture/') && !Object.hasOwn(local, name),
  );
  const designRegistry = usesDesignRegistry
    ? '@vxture:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}\n'
    : '';
  await write(directory, '.npmrc', 'registry=https://registry.npmjs.org/\nauto-install-peers=false\n' + designRegistry);
  // Frozen workspace installation does not populate registry resolution metadata.
  // Public fixture dependencies may resolve online on a clean runner; private
  // packages remain pinned to local tarballs through both dependencies and overrides.
  pnpm(['install', '--ignore-workspace', offline ? '--offline' : '--prefer-offline', '--ignore-scripts', '--lockfile=false'], directory);
  return directory;
}
