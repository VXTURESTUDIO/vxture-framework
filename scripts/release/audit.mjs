import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { selectReleasePackages, RELEASE_ACCEPTANCE } from './matrix.mjs';
import { assertReleaseReady } from './policy.mjs';
import { readReleaseEvidence, releaseSourceDigest, releaseSourceState } from './evidence.mjs';
import { releaseTarget } from './channels.mjs';

const root = resolve(import.meta.dirname, '../..');
const policy = JSON.parse(await readFile(resolve(root, 'release-policy.json'), 'utf8'));
const packages = await Promise.all(policy.packages.map(item => readFile(resolve(root, item.directory, 'package.json'), 'utf8').then(JSON.parse)));
const profile = releaseTarget(), { channel, selection } = profile, selected = selectReleasePackages(policy, packages, selection);
const source = releaseSourceState(root), inputDigest = await releaseSourceDigest(root), blockers = [];
if (source.dirty) blockers.push('uncommitted-source');
const approval = channel === 'rc' ? policy.prerelease : policy;
if (approval?.stage !== 'ready') blockers.push('policy-stage-' + approval?.stage);
for (const key of profile.acceptance) if (approval?.readiness[key] !== true) blockers.push('acceptance-' + key);
for (const manifest of packages.filter(pkg => selected.some(item => item.name === pkg.name))) {
  if (manifest.private) blockers.push('private-package-' + manifest.name);
  if (manifest.version === '0.0.0') blockers.push('bootstrap-version-' + manifest.name);
}
let evidence = { verified: false };
try { const result = await readReleaseEvidence(root, source.sha, inputDigest, channel, selection); evidence = { verified: true, digest: result.digest }; }
catch (error) { blockers.push('acceptance-evidence-missing-or-stale'); evidence.reason = error.code ?? error.message; }
let policyReady = false;
try { assertReleaseReady(policy, packages, channel, selection); policyReady = true; } catch { /* Enumerated above; never promote flags. */ }
if (!policyReady) blockers.push('release-policy-or-manifests-not-ready');
blockers.push('remote-protections-not-verified', 'independent-human-approval-not-performed');
const report = { schemaVersion: 1, channel, selection, deferredAcceptance: profile.deferred, selected: selected.map(item => item.name), sourceSha: source.sha, sourceDigest: inputDigest, dirty: source.dirty, policyReady, evidence, blockers, protections: 'not-queried-use-protected-workflow-preflight', humanApproval: 'not-performed', publishable: false };
const out = resolve(root, 'output/release-audit'); await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
// A successful inventory is not release readiness; --strict fails on known blockers.
if (process.argv.includes('--strict') && blockers.length) process.exitCode = 1;
