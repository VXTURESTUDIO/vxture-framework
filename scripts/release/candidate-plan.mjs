import assert from 'node:assert/strict';
import { assertChannelVersion } from './channels.mjs';
/** Describe source edits for review; never assign approval or fabricate registry versions. */
export function candidateEdits(plan, manifests) {
  assert.equal(plan.schemaVersion, 1); assert.equal(plan.channel, 'rc'); assert.equal(plan.selection, 'app');
  assert.ok(['proposed-not-applied', 'source-prepared'].includes(plan.status)); assert.equal(plan.published, false);
  assertChannelVersion(plan.designSystem, 'rc');
  const names = ['@vxturestudio/app-framework', '@vxturestudio/app-framework-server'];
  assert.deepEqual(Object.keys(plan.packages).sort(), [...names].sort());
  assert.equal(new Set(Object.values(plan.packages)).size, 1, 'Initial App pair must share one contract version');
  return names.map(name => {
    const source = manifests.find(pkg => pkg.name === name); assert.ok(source, 'Source package missing'); assertChannelVersion(plan.packages[name], 'rc');
    const target = { ...source, version: plan.packages[name], private: false };
    if (name.endsWith('-server')) assert.equal(source.dependencies?.[names[0]], 'workspace:*');
    else target.peerDependencies = { ...source.peerDependencies, '@vxture/design-system': plan.designSystem };
    if (plan.status === 'source-prepared') {
      assert.equal(source.version, target.version, 'Prepared source version differs from the App RC plan');
      assert.equal(source.private, false, 'Prepared source must be packable for the App RC');
      assert.deepEqual(source.peerDependencies, target.peerDependencies, 'Prepared DS peer differs from the App RC plan');
    }
    return { name, before: { version: source.version, private: source.private, designSystem: source.peerDependencies?.['@vxture/design-system'] ?? null }, target,
      scope: 'Review proposal only; do not publish or mount without registry evidence and reviewed source adoption' };
  });
}
