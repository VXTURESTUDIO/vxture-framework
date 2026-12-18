import assert from 'node:assert/strict';
import { assertChannelVersion } from './channels.mjs';
import { RELEASE_PACKAGES } from './matrix.mjs';
/** Describe source edits for review; never assign approval or fabricate registry versions. */
export function candidateEdits(plan, manifests) {
  assert.equal(plan.schemaVersion, 1); assert.equal(plan.channel, 'rc');
  assert.ok(['app', 'ai'].includes(plan.selection), 'A candidate must describe one complete package pair');
  assert.ok(['proposed-not-applied', 'source-prepared', 'historical'].includes(plan.status));
  assert.equal(plan.published, plan.status === 'historical');
  assertChannelVersion(plan.designSystem, 'rc');
  const names = RELEASE_PACKAGES.filter(item => item.group === plan.selection).map(item => item.name);
  assert.deepEqual(Object.keys(plan.packages).sort(), [...names].sort());
  assert.equal(new Set(Object.values(plan.packages)).size, 1, 'Candidate pair must share one contract version');
  return names.map(name => {
    const source = manifests.find(pkg => pkg.name === name); assert.ok(source, 'Source package missing'); assertChannelVersion(plan.packages[name], 'rc');
    const target = { ...source, version: plan.packages[name], private: false };
    if (name.endsWith('-server')) assert.equal(source.dependencies?.[names[0]], 'workspace:*');
    else target.peerDependencies = { ...source.peerDependencies, '@vxture/design-system': plan.designSystem };
    if (plan.status === 'source-prepared') {
      assert.equal(source.version, target.version, 'Prepared source version differs from the RC plan');
      assert.equal(source.private, false, 'Prepared source must be packable for the RC');
      assert.deepEqual(source.peerDependencies, target.peerDependencies, 'Prepared DS peer differs from the RC plan');
    }
    return { name, before: { version: source.version, private: source.private, designSystem: source.peerDependencies?.['@vxture/design-system'] ?? null }, target,
      scope: 'Review proposal only; do not publish or mount without registry evidence and reviewed source adoption' };
  });
}
