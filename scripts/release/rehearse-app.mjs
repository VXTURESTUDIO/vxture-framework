import assert from 'node:assert/strict';
import { mkdir, mkdtemp, cp, readFile, writeFile, realpath } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { candidateEdits } from './candidate-plan.mjs';
import { runPnpm, readReleaseArchive } from './runtime.mjs';
import { digest, releaseSourceDigest } from './evidence.mjs';
import { assertPackedManifest } from './matrix.mjs';

// A review rehearsal is intentionally separate from release:prepare and never produces
// its acceptance index or publish manifest. Local file resolution must remain explicit.
const root = resolve(import.meta.dirname, '../..'), ds = process.env.DS_CANDIDATE_ROOT, product = process.env.VXTPL_CANDIDATE_ROOT;
assert.ok(ds && product, 'Explicit DS and vxtpl checkouts required');
const plan = JSON.parse(await readFile(resolve(root, 'release-candidate.json'), 'utf8'));
const sources = await Promise.all(['framework', 'framework-server'].map(name => readFile(resolve(root, 'packages', name, 'package.json'), 'utf8').then(JSON.parse)));
const edits = candidateEdits(plan, sources), sourceBefore = await releaseSourceDigest(root);
await mkdir(resolve(root, 'output/rp03b'), { recursive: true });
const directory = await mkdtemp(resolve(root, 'output/rp03b/cohort-')), tarballs = resolve(directory, 'tarballs'); await mkdir(tarballs);
await writeFile(resolve(directory, 'package.json'), '{"private":true,"type":"module","packageManager":"pnpm@10.30.3"}\n');
await writeFile(resolve(directory, 'pnpm-workspace.yaml'), 'packages: []\n');
await writeFile(resolve(directory, '.npmrc'), 'registry=https://registry.npmjs.org/\nauto-install-peers=false\n');
runPnpm(['build'], root);
const artifacts = [], substitutions = [];
for (const folder of ['design-tokens', 'design-ui', 'design-system']) {
  const source = resolve(ds, 'packages', folder), manifest = JSON.parse(await readFile(resolve(source, 'package.json'), 'utf8'));
  if (folder === 'design-system') assert.equal(manifest.version, plan.designSystem);
  assert.match(manifest.version, /-rc\.[0-9]+$/);
  const file = folder + '-' + manifest.version + '.tgz';
  runPnpm(['--config.ignore-scripts=true', 'pack', '--out', resolve(tarballs, file)], source);
  const archive = await readReleaseArchive(tarballs, file); assert.equal(archive.manifest.version, manifest.version);
  artifacts.push({ name: manifest.name, version: manifest.version, file, sha256: digest(archive.bytes) });
}
for (const edit of edits) {
  const folder = edit.name.endsWith('-server') ? 'framework-server' : 'framework', staging = resolve(directory, 'review-only', folder); await mkdir(staging, { recursive: true });
  const target = structuredClone(edit.target);
  if (folder === 'framework-server') target.dependencies['@vxturestudio/app-framework'] = plan.packages['@vxturestudio/app-framework'];
  substitutions.push({ name: edit.name, source: edit.before, proposed: { version: target.version, private: target.private, peerDependencies: target.peerDependencies ?? null, dependencies: target.dependencies ?? null }, scope: 'Isolated review rehearsal only; source manifests unchanged' });
  for (const entry of ['dist', 'README.md', ...(target.files.includes('styles') ? ['styles'] : [])]) await cp(resolve(root, 'packages', folder, entry), resolve(staging, entry), { recursive: true });
  await writeFile(resolve(staging, 'package.json'), JSON.stringify(target, null, 2) + '\n');
  const file = folder + '-' + target.version + '.tgz'; runPnpm(['--config.ignore-scripts=true', 'pack', '--out', resolve(tarballs, file)], staging);
  const archive = await readReleaseArchive(tarballs, file); assertPackedManifest(edit.target, archive.manifest, edits.map(item => item.target));
  artifacts.push({ name: edit.name, version: target.version, file, sha256: digest(archive.bytes) });
}
const rootManifest = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const peers = ['react', 'react-dom', '@phosphor-icons/react', 'tailwindcss', 'tailwindcss-animate', 'typescript', '@types/node', '@types/react', '@types/react-dom', 'esbuild'];
const fileSpec = item => 'file:./tarballs/' + item.file;
const overrides = Object.fromEntries(artifacts.map(item => [item.name, fileSpec(item)]));
const manifest = { private: true, type: 'module', packageManager: 'pnpm@10.30.3', dependencies: Object.fromEntries([...artifacts.map(item => [item.name, fileSpec(item)]), ...peers.map(name => [name, rootManifest.devDependencies[name]]), ['jose', sources[1].dependencies.jose]]), pnpm: { overrides } };
await writeFile(resolve(directory, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
const installation = runPnpm(['install', '--ignore-scripts', '--ignore-workspace'], directory); await writeFile(resolve(directory, 'install.log'), installation);
for (const item of artifacts) {
  const path = await realpath(resolve(directory, 'node_modules', item.name)), rel = relative(await realpath(directory), path);
  assert.ok(!rel.startsWith('..') && !isAbsolute(rel), 'Installed package escaped the consumer');
  const installed = JSON.parse(await readFile(resolve(path, 'package.json'), 'utf8')); assert.equal(installed.version, item.version);
}
const probe = await import(pathToFileURL(resolve(directory, 'node_modules/@vxturestudio/app-framework-server/dist/index.js')));
assert.equal(typeof probe.createRegisteredPlaneApp, 'function');
const candidate = spawnSync(process.execPath, [resolve(product, 'scripts/framework-migration/verify-vt02.mjs')], { cwd: product, encoding: 'utf8', timeout: 180000, windowsHide: true,
  env: { ...process.env, FW_INSTALLED_CONSUMER: directory, VT02_OUTPUT: resolve(directory, 'product-evidence') } });
await writeFile(resolve(directory, 'product-check.log'), (candidate.stdout ?? '') + (candidate.stderr ?? '')); assert.equal(candidate.status, 0, 'Actual product adapters failed against the proposed package cohort');
assert.equal(await releaseSourceDigest(root), sourceBefore, 'Rehearsal changed Framework source');
const report = { passed: true, scope: 'Local proposed RC review rehearsal; not registry adoption, publication or release approval', directory, sourceSha: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), sourceDigest: sourceBefore, plan, substitutions, artifacts,
  consumerLock: { file: resolve(directory, 'pnpm-lock.yaml'), sha256: digest(await readFile(resolve(directory, 'pnpm-lock.yaml'))) }, product: JSON.parse(await readFile(resolve(directory, 'product-evidence/candidate.json'), 'utf8')),
  registryInstalled: false, published: false, releaseReady: false, sourceManifestChanged: false };
await writeFile(resolve(root, 'output/rp03b/rehearsal.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ passed: true, directory, packages: artifacts.length, productChecks: report.product.checks.length, published: false }));
