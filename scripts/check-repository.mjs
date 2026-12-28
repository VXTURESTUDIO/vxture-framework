import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { assertContractLedger, ledgerPath } from './check-contract-ledger.mjs';
import { assertHeaderContract } from './header-contract.mjs';
import { assertContextPin } from './context-reference.mjs';
import { assertWorkspace } from './check-framework-boundaries.mjs';
import { checkOwnership } from './af01/ownership.mjs';
import { selectReleasePackages } from './release/matrix.mjs';
import { RC_ACCEPTANCE, STABLE_ACCEPTANCE, assertChannelVersion } from './release/channels.mjs';
import { candidateEdits } from './release/candidate-plan.mjs';

const json = async file => JSON.parse(await readFile(file, 'utf8'));
const root = await json('package.json');
await assertWorkspace();
await checkOwnership();
const ai = await json('packages/ai-framework/package.json');
assert.deepEqual(Object.keys(ai.exports), ['.', './contracts', './controller', './react', './styles/panel.css']);
assert.ok(!ai.dependencies, 'AI core has no runtime dependency');
assert.deepEqual(Object.keys(ai.peerDependencies).sort(), ['@vxture/design-system','react']);
assert.equal(ai.peerDependencies.react, '^19.0.0');
assert.match(ai.peerDependencies['@vxture/design-system'], /^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)(?:-rc\.(?:0|[1-9][0-9]*))?$/, 'AI DS peer must name an exact reviewed stable or RC version');
assert.ok(Object.values(ai.peerDependenciesMeta).every(p=>p.optional), 'Pure entry consumers require no UI installation');
const aiServer = await json('packages/ai-framework-server/package.json');
assert.deepEqual(aiServer.dependencies, {'@vxturestudio/ai-framework':'workspace:*'});
assert.deepEqual(Object.keys(aiServer.exports), ['.', './sqlite']);
for (const entry of Object.values(aiServer.exports)) {
  assert.equal(entry.browser, null, 'AI server cannot be imported in browsers');
  assert.ok(entry.node.import && entry.types);
}
assert.equal(root.private, true);
assert.equal(root.packageManager, 'pnpm@10.30.3');
assert.equal(root.frameworkPhase, 'PF02');
const policy = await json('release-policy.json');
assert.equal(policy.visibility, 'public');
assert.equal(policy.packageVisibility, 'private');
assert.equal(policy.repository, 'VXTURESTUDIO/vxture-framework');
assert.equal(policy.environment, 'package-release');
assert.ok(policy.reviewerIds.length > 0);
const manifests = await Promise.all(policy.packages.map(item => json(`${item.directory}/package.json`)));
selectReleasePackages(policy, manifests);
const appCandidate = await json('release-candidate.json');
const aiCandidate = await json('release-ai-candidate.json');
assert.equal(appCandidate.selection, 'app');
assert.equal(aiCandidate.selection, 'ai');
const preparedNames = new Set([appCandidate, aiCandidate].flatMap(candidate => {
  const edits = candidateEdits(candidate, manifests);
  return candidate.status === 'source-prepared' ? edits.map(edit => edit.name) : [];
}));
if (policy.stableCandidate) {
  const { version, designSystem } = policy.stableCandidate;
  assertChannelVersion(version, 'stable');
  assertChannelVersion(designSystem, 'stable');
  assert.equal(root.devDependencies['@vxture/design-system'], designSystem);
  for (const manifest of manifests) {
    assert.equal(manifest.version, version);
    assert.equal(manifest.private, false);
    if (!manifest.name.endsWith('-server')) assert.equal(manifest.peerDependencies['@vxture/design-system'], designSystem);
    preparedNames.add(manifest.name);
  }
}
assert.deepEqual(Object.keys(policy.readiness).sort(), [...STABLE_ACCEPTANCE].sort());
assert.deepEqual(Object.keys(policy.prerelease.readiness).sort(), [...RC_ACCEPTANCE].sort());
for (const item of policy.packages) {
  const pkg = await json(`${item.directory}/package.json`);
  assert.equal(pkg.name, item.name);
  assert.equal(pkg.repository.url, 'https://github.com/VXTURESTUDIO/vxture-framework.git');
  assert.equal(pkg.publishConfig.registry, 'https://npm.pkg.github.com');
  if (policy.stage === 'planned' && policy.prerelease.stage === 'planned' && !preparedNames.has(pkg.name)) {
    assert.equal(pkg.private, true, 'Planned packages must not publish');
    assert.ok(pkg.exports, 'PF01 requires real built exports while publication remains blocked');
    assert.equal(pkg.version, '0.0.0', 'No release version assigned during boundary foundation');
  }
}
async function docs(directory) {
  for (const item of await readdir(directory, { withFileTypes: true })) {
    // Platform taxonomy permits numbered domain documents beyond 99 and exempts non-Markdown
    // artifacts. The approved standalone Framework plan retains its stable fwNN links.
    const plan=directory==='docs/30-design/framework-system-plan';
    if(item.isDirectory())assert.ok(/^\d{2}-[a-z0-9-]+$/.test(item.name)||directory==='docs/30-design'&&item.name==='framework-system-plan',`Unnumbered docs directory: ${item.name}`);
    else if(item.name.endsWith('.md'))assert.ok(/^\d{2,}-[a-z0-9-]+\.md$/.test(item.name)||plan&&/^fw\d{2}-[a-z0-9-]+\.md$/.test(item.name),`Unnumbered docs: ${item.name}`);
    if (item.isDirectory()) await docs(`${directory}/${item.name}`);
  }
}
await docs('docs');
assertContractLedger(await json(ledgerPath));
assertHeaderContract(await json('docs/30-design/61-header-modes.json'));
assertContextPin(await json('docs/30-design/22-platform-contract-pin.json'));
const workflow = await readFile('.github/workflows/release.yml', 'utf8');
assert.ok(workflow.includes('environment: package-release'));
assert.equal((workflow.match(/node scripts\/release\/preflight\.mjs/g) ?? []).length, 2, 'Both sides of approval must check protections');
assert.ok(workflow.includes("if: github.ref == 'refs/heads/main' && github.ref_protected && github.event.repository.private && inputs.dry_run"));
assert.ok(workflow.includes('run-id: ${{ inputs.dry_run_id }}'));
assert.ok(workflow.includes('default: true'));
assert.ok(!workflow.includes('pull_request_target') && !workflow.includes('tags:'), 'No unreviewed release trigger');
console.log('Repository structure, documentation and release foundation checks passed (not package implementation acceptance).');
