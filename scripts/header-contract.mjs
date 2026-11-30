import assert from 'node:assert/strict';

// PF00 validates configuration only. Rendering and authorization are separate gates.
export function assertHeaderMode(contract, mode) {
  assert.match(mode.id, /^[a-z][a-z0-9-]*$/);
  assert.deepEqual(Object.keys(mode.visible).sort(), ['G4', 'G5', 'G6', 'G7']);
  Object.values(mode.visible).forEach(value => assert.equal(typeof value, 'boolean'));
  assert.ok(Array.isArray(mode.actions));
  assert.equal(new Set(mode.actions).size, mode.actions.length, 'Duplicate actions');
  mode.actions.forEach(action => {
    assert.match(action, /^[a-z][a-z0-9-]*$/);
    assert.ok(!['login', 'sign-in', 'sign-up'].includes(action), 'Authentication belongs to gate');
  });
  if (mode.region !== null) {
    const allowed = contract.region.allowedGroups;
    const start = allowed.indexOf(mode.region.from);
    const end = allowed.indexOf(mode.region.to);
    assert.ok(start >= 0 && end >= start, 'Region must span a contiguous G4-G7 range');
    for (const group of allowed.slice(start, end + 1)) {
      assert.equal(mode.visible[group], false, 'Region overlaps a visible standard group');
    }
    assert.match(mode.region.componentKey, /^[a-z][a-z0-9-]*$/);
    assert.ok(contract.region.overflow.includes(mode.region.overflow), 'Explicit region overflow required');
    assert.equal(mode.searchConflict, mode.visible.G6 ? 'replace-region-preserve-state' : 'search-disabled', 'Explicit search/region conflict policy required');
  } else assert.equal(mode.searchConflict, 'none');
}

export function assertHeaderContract(contract) {
  assert.equal(contract.schemaVersion, 1);
  assert.equal(contract.status, 'design-contract-not-rendered');
  assert.deepEqual(contract.groupOrder, Array.from({ length: 9 }, (_, i) => `G${i + 1}`));
  assert.deepEqual(contract.persistentGroups, ['G1', 'G2', 'G3', 'G9']);
  assert.deepEqual(contract.configurableGroups, ['G4', 'G5', 'G6', 'G7']);
  assert.equal(contract.actionGroup, 'G8');
  assert.deepEqual(contract.spacing, { betweenGroups: 16, withinGroup: 8, withinActions: 4 });
  assert.deepEqual(contract.identity, { launcherOuter: 32, launcherIcon: 24, logo: 32, ai: 32, avatar: 32 });
  assert.deepEqual(contract.search, {
    idle: 'icon', expanded: 'inline', navigation: 'collapse-to-icon',
    close: 'restore-page-configuration-and-focus',
    customRegionConflict: ['replace-region-preserve-state', 'search-disabled'],
  });
  assert.deepEqual(contract.region, {
    allowedGroups: ['G4', 'G5', 'G6', 'G7'], maxRegions: 1, singleLine: true,
    contiguous: true, overlap: 'explicitly-hidden-only',
    overflow: ['collapse', 'horizontal-scroll', 'compact-variant'], stateOwner: 'product',
  });
  assert.ok(Array.isArray(contract.modes) && contract.modes.length > 0);
  assert.equal(new Set(contract.modes.map(mode => mode.id)).size, contract.modes.length);
  contract.modes.forEach(mode => assertHeaderMode(contract, mode));
  const standard = contract.modes.find(mode => mode.id === 'standard');
  assert.ok(standard && Object.values(standard.visible).every(Boolean) && standard.region === null, 'Standard shows all groups');
}
