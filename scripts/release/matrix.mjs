import assert from 'node:assert/strict';

export const RELEASE_PACKAGES = Object.freeze([
  { directory: 'packages/framework', name: '@vxturestudio/app-framework', group: 'app' },
  { directory: 'packages/framework-server', name: '@vxturestudio/app-framework-server', group: 'app' },
  { directory: 'packages/ai-framework', name: '@vxturestudio/ai-framework', group: 'ai' },
  { directory: 'packages/ai-framework-server', name: '@vxturestudio/ai-framework-server', group: 'ai' },
].map(Object.freeze));
export const RELEASE_ACCEPTANCE = Object.freeze([
  'frameworkImplementation', 'packedConsumers', 'productIsolation', 'browserServerBoundary',
  'figmaParity', 'vxtplAcceptance', 'realPlatformAcceptance', 'userVisualAcceptance',
]);

/** Selection changes artifact scope, never acceptance or approval requirements. */
export function selectReleasePackages(policy, manifests, selection = 'all') {
  assert.deepEqual(policy.packages, RELEASE_PACKAGES.map(({ directory, name }) => ({ directory, name })), 'Release inventory must contain the exact four App/AI packages');
  assert.equal(manifests.length, RELEASE_PACKAGES.length, 'Manifest inventory is incomplete');
  assert.ok(['all', 'app', 'ai'].includes(selection), 'Unknown release package selection');
  const identities = new Set(RELEASE_PACKAGES.map(item => item.name));
  for (const [index, manifest] of manifests.entries()) {
    const owner = RELEASE_PACKAGES[index];
    assert.equal(manifest.name, owner.name, 'Manifest identity differs from release inventory');
    assert.equal(manifest.repository?.directory, owner.directory, 'Manifest repository directory differs');
    const expected = owner.name.endsWith('-server') ? owner.name.slice(0, -7) : null;
    const internal = Object.entries(manifest.dependencies ?? {}).filter(([name]) => name.startsWith('@vxturestudio/'));
    assert.deepEqual(internal.map(([name]) => name), expected ? [expected] : [], 'Unexpected internal release dependency');
    for (const [name, spec] of internal) {
      assert.ok(identities.has(name), 'Internal dependency is outside release inventory');
      const target = manifests.find(item => item.name === name);
      assert.ok(spec === 'workspace:*' || spec === target.version, 'Internal dependency must resolve to the exact released version');
    }
  }
  return RELEASE_PACKAGES.filter(item => selection === 'all' || item.group === selection);
}

export function assertPackedManifest(source, packed, manifests) {
  assert.equal(packed.name, source.name, 'Packed package identity differs');
  assert.equal(packed.version, source.version, 'Packed package version differs');
  assert.notEqual(packed.private, true, 'Packed bootstrap package cannot publish');
  assert.equal(packed.publishConfig?.registry, 'https://npm.pkg.github.com');
  assert.deepEqual(packed.exports, source.exports, 'Packed exports differ from validated source');
  assert.deepEqual(Object.keys(packed.dependencies ?? {}).sort(), Object.keys(source.dependencies ?? {}).sort(), 'Packed dependency inventory differs from source');
  assert.deepEqual(packed.peerDependencies, source.peerDependencies, 'Packed peer dependencies differ from source');
  for (const [name, spec] of Object.entries(packed.dependencies ?? {})) {
    assert.ok(!spec.startsWith('workspace:') && !spec.startsWith('file:') && !spec.startsWith('link:'), 'Unresolved local dependency in tarball');
    if (name.startsWith('@vxturestudio/')) {
      const target = manifests.find(item => item.name === name);
      assert.ok(target, 'Unknown internal packed dependency');
      assert.equal(spec, target.version, 'Packed internal dependency is not exact');
    }
  }
  for (const [name, spec] of Object.entries(source.dependencies ?? {})) {
    assert.equal(packed.dependencies?.[name], spec === 'workspace:*' ? manifests.find(item => item.name === name)?.version : spec, 'Packed dependency differs from source');
  }
}
