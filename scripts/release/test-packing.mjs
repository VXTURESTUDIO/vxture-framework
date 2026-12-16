import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { RELEASE_PACKAGES, selectReleasePackages } from './matrix.mjs';
import { readReleaseArchive, runPnpm } from './runtime.mjs';
import { verifyReleaseArtifacts } from './artifacts.mjs';
import { digest } from './evidence.mjs';

const root = resolve(import.meta.dirname, '../..'); await mkdir(resolve(root, 'output'), { recursive: true }); const directory = await mkdtemp(resolve(root, 'output/release-pack-'));
await writeFile(resolve(directory, 'pnpm-workspace.yaml'), 'packages:\n  - packages/*\n');
await writeFile(resolve(directory, 'package.json'), JSON.stringify({ private: true, packageManager: 'pnpm@10.30.3' }));
const policy = JSON.parse(await readFile(resolve(root, 'release-policy.json'), 'utf8')), packages = [];
for (const item of RELEASE_PACKAGES) {
  const path = resolve(directory, item.directory);await mkdir(path, { recursive: true });
  const source = JSON.parse(await readFile(resolve(root, item.directory, 'package.json'), 'utf8'));
  const manifest = { ...source, private: false, version: '1.2.3-rc.1', scripts: { ...source.scripts, prepack: 'node -e "process.exit(91)"' } };packages.push(manifest);
  await writeFile(resolve(path, 'package.json'), JSON.stringify(manifest));
  for (const folder of ['dist', 'README.md', ...(source.files.includes('styles') ? ['styles'] : [])]) await cp(resolve(root, item.directory, folder), resolve(path, folder), { recursive: true });
}
await mkdir(resolve(directory, 'node_modules/@vxturestudio'), { recursive: true });
for (const item of RELEASE_PACKAGES) await symlink(resolve(directory, item.directory), resolve(directory, 'node_modules', item.name), process.platform === 'win32' ? 'junction' : 'dir');
for (const item of RELEASE_PACKAGES.filter(item => item.name.endsWith('-server'))) {
  const core = RELEASE_PACKAGES.find(core => core.name === item.name.slice(0, -7)), modules = resolve(directory, item.directory, 'node_modules/@vxturestudio');
  await mkdir(modules, { recursive: true });
  await symlink(resolve(directory, core.directory), resolve(modules, core.name.split('/')[1]), process.platform === 'win32' ? 'junction' : 'dir');
}
const out = resolve(directory, 'tarballs');await mkdir(out);
const artifacts = [];
for (const item of selectReleasePackages(policy, packages)) {
  const file = item.name.split('/')[1] + '.tgz';
  runPnpm(['--config.ignore-scripts=true', 'pack', '--json', '--out', resolve(out, file)], resolve(directory, item.directory));
  const archive = await readReleaseArchive(out, file);
  artifacts.push({ name: item.name, version: '1.2.3-rc.1', file, sha256: digest(archive.bytes) });
}
const sourceSha = 'a'.repeat(40), evidenceDigest = 'b'.repeat(64), options = { policy, packages, channel: 'rc', sourceSha, evidenceDigest, readArchive: file => readReleaseArchive(out, file) };
for (const selection of ['all', 'app', 'ai']) {
  const selected = selectReleasePackages(policy, packages, selection), record = { schemaVersion: 1, channel: 'rc', sourceSha, acceptanceDigest: evidenceDigest, selection, artifacts: artifacts.filter(item => selected.some(pkg => pkg.name === item.name)) };
  await verifyReleaseArtifacts(record, { ...options, selection });
}
const server = await readReleaseArchive(out, 'ai-framework-server.tgz');
assert.equal(server.manifest.dependencies['@vxturestudio/ai-framework'], '1.2.3-rc.1');
await writeFile(resolve(root, 'output/release-pack-result.json'), JSON.stringify({ passed: true, directory, fixtureOnly: true, published: false, artifacts }, null, 2));
console.log('Four real pnpm tarballs, exact workspace pins, exports and all three selections passed; isolated hypothetical version only, no publication.');
