import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve, relative } from 'node:path';
import { assertReleaseReady } from './policy.mjs';

const policy = JSON.parse(await readFile('release-policy.json', 'utf8'));
const packages = await Promise.all(policy.packages.map(item => readFile(`${item.directory}/package.json`, 'utf8').then(JSON.parse)));
assertReleaseReady(policy, packages);
// Implementation phases must add these real consumers. No successful stub is permitted.
const root = JSON.parse(await readFile('package.json', 'utf8'));
const validation = ['build', 'test:packed', 'test:isolation', 'test:browser-boundary', 'check:evidence'];
for (const key of validation) assert.ok(root.scripts[key], `Required implementation check is missing: ${key}`);
const execute = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'pipe', encoding: 'utf8' });
for (const key of validation) execute('pnpm', ['run', key]);
const output = resolve('output/release');
await mkdir(output, { recursive: true });
const artifacts = [];
for (const item of policy.packages) {
  const result = JSON.parse(execute('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', output], item.directory))[0];
  assert.ok(result.files.some(file => file.path.startsWith('dist/')), 'Packed implementation is absent');
  assert.ok(!result.files.some(file => /(?:^|\/)(?:\.env(?:\.|$)|node_modules\/|runtime\/)/.test(file.path)), 'Unsafe package payload');
  const path = resolve(output, result.filename);
  artifacts.push({ name: result.name, version: result.version, file: relative(output, path), sha256: createHash('sha256').update(await readFile(path)).digest('hex') });
}
await writeFile(resolve(output, 'manifest.json'), JSON.stringify({ sourceSha: process.env.GITHUB_SHA, artifacts }, null, 2) + '\n');
console.log('Validated tarballs prepared; no package was published.');
