import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFile, cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { candidateEdits } from './candidate-plan.mjs';
import { digest, releaseSourceDigest, releaseSourceState } from './evidence.mjs';
import { assertPackedManifest } from './matrix.mjs';
import { readReleaseArchive, runPnpm } from './runtime.mjs';
import { installConsumer } from '../pf01/helpers.mjs';

const root = resolve(import.meta.dirname, '../..');
const json = file => readFile(file, 'utf8').then(JSON.parse);
const { sha } = releaseSourceState(root, process.env.GITHUB_SHA ?? execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim());
const sourceDigest = await releaseSourceDigest(root);
const product = process.env.VXTPL_CANDIDATE_ROOT, productSha = process.env.VXTPL_CANDIDATE_SHA;
assert.ok(product && /^[a-f0-9]{40}$/.test(productSha ?? ''), 'Exact clean product candidate checkout is required');
releaseSourceState(product, productSha);

const plan = await json(resolve(root, 'release-candidate.json'));
assert.notEqual(plan.status, 'historical', 'A published historical RC is not an active review candidate');
const workspaces = ['framework', 'framework-server'].map(name => resolve(root, 'packages', name));
const manifests = await Promise.all(workspaces.map(directory => json(resolve(directory, 'package.json'))));
const edits = candidateEdits(plan, manifests);
const targets = edits.map(({ target }) => target);
const base = resolve(root, 'output', 'app-rc-review');
await mkdir(base, { recursive: true });
const output = await mkdtemp(resolve(base, 'candidate-'));
const review = resolve(output, 'artifact');
await mkdir(review);

runPnpm(['run', 'build'], root);
const artifacts = [];
for (const [index, target] of targets.entries()) {
  const directory = resolve(output, 'staging', String(index));
  await mkdir(directory, { recursive: true });
  for (const entry of target.files) await cp(resolve(workspaces[index], entry), resolve(directory, entry), { recursive: true });
  const packed = structuredClone(target);
  if (index === 1) packed.dependencies[targets[0].name] = targets[0].version;
  await writeFile(resolve(directory, 'package.json'), JSON.stringify(packed, null, 2) + '\n');
  const file = target.name.slice(1).replace('/', '-') + '-' + target.version + '.tgz';
  const path = resolve(review, file);
  runPnpm(['--config.ignore-scripts=true', 'pack', '--out', path], directory);
  const archive = await readReleaseArchive(review, file);
  assertPackedManifest(target, archive.manifest, targets);
  artifacts.push({ name: target.name, version: target.version, file, path, sha256: digest(archive.bytes) });
}
const { devDependencies } = await json(resolve(root, 'package.json'));
const dependencies = Object.fromEntries(['typescript', '@types/node', '@types/react', '@types/react-dom',
  'react', 'react-dom', 'esbuild', '@vxture/design-system'].map(name => [name, devDependencies[name]]));
dependencies.jose = targets[1].dependencies.jose;
assert.equal(dependencies['@vxture/design-system'], plan.designSystem);
const consumer = await installConsumer(artifacts, dependencies);
const hostOutput = resolve(output, 'host-evidence');
const result = spawnSync(process.execPath, [resolve(product, 'scripts/framework-migration/verify-vt02.mjs')], {
  cwd: product, encoding: 'utf8', windowsHide: true, timeout: 180000,
  env: { ...process.env, FW_INSTALLED_CONSUMER: consumer, VT02_OUTPUT: hostOutput, NODE_AUTH_TOKEN: '' },
});
await writeFile(resolve(output, 'candidate-host.log'), (result.stdout ?? '') + (result.stderr ?? ''));
assert.equal(result.status, 0, 'Installed App candidate failed the product adapter check');
const host = await json(resolve(hostOutput, 'candidate.json'));
assert.ok(host.passed && host.typecheck?.strict && host.typecheck?.sourceAliases === false &&
  host.checks?.length > 0 && host.checks.every(check => check.passed === true), 'Missing adapter verification');
releaseSourceState(product, productSha);
releaseSourceState(root, sha);
assert.equal(await releaseSourceDigest(root), sourceDigest, 'Preparation changed release inputs');

await writeFile(resolve(review, 'review.json'), JSON.stringify({
  schemaVersion: 1, purpose: 'private-app-rc-review', eligibleForPublication: false,
  sourceSha: sha, sourceDigest, productSha, channel: plan.channel, selection: plan.selection,
  designSystem: plan.designSystem, adapterChecks: host.checks.length,
  artifacts: artifacts.map(({ name, version, file, sha256 }) => ({ name, version, file, sha256 })),
}, null, 2) + '\n');
if (process.env.GITHUB_OUTPUT) {
  await appendFile(process.env.GITHUB_OUTPUT, `review_directory=${review}\n`);
}
console.log(`Private App RC review bundle ready. ${host.checks.length} installed product checks passed.`);
