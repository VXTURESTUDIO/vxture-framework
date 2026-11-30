import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertHeaderContract, assertHeaderMode } from '../scripts/header-contract.mjs';

const contract = JSON.parse(readFileSync('docs/30-design/61-header-modes.json', 'utf8'));
test('all Header mode examples satisfy the design contract', () => assertHeaderContract(contract));
const negatives = [
  ['fixed group reordered', c => { c.groupOrder.reverse(); }],
  ['default search box restored', c => { c.search.idle = 'box'; }],
  ['wrong launcher size', c => { c.identity.launcherOuter = 24; }],
  ['group gap compressed', c => { c.spacing.betweenGroups = 8; }],
  ['standard missing tenant', c => { c.modes[0].visible.G4 = false; }],
  ['login button in Header', c => { c.modes[0].buttons[0].functionKey = 'sign-in'; }],
  ['G8 changed into arbitrary content', c => { c.buttonGroup.kind = 'slot'; }],
  ['G8 arbitrary action list', c => { c.modes[0].actions = ['notifications']; }],
  ['G8 missing button label', c => { delete c.modes[0].buttons[0].labelKey; }],
  ['G8 missing button function', c => { delete c.modes[0].buttons[0].functionKey; }],
  ['region covers visible group', c => { c.modes[2].visible.G5 = true; }],
  ['region covers avatar', c => { c.modes[2].region.to = 'G9'; }],
  ['reversed region', c => { c.modes[2].region.from = 'G7'; c.modes[2].region.to = 'G4'; }],
  ['region loses dirty state', c => { c.modes[3].searchConflict = 'unmount-region'; }],
  ['no overflow policy', c => { delete c.modes[2].region.overflow; }],
  ['claims rendered acceptance', c => { c.status = 'accepted'; }],
];
for (const [name, mutate] of negatives) test(name, () => {
  const copy = structuredClone(contract);
  mutate(copy);
  assert.throws(() => assertHeaderContract(copy));
});
test('products may add their own compliant mode instead of a fixed preset list', () => {
  assertHeaderMode(contract, {
    id: 'product-path', visible: { G4: false, G5: false, G6: false, G7: true },
    buttons: [{ id: 'publish', labelKey: 'header.publish', functionKey: 'publish' }], region: { from: 'G4', to: 'G6', componentKey: 'path', overflow: 'horizontal-scroll' },
    searchConflict: 'search-disabled',
  });
});
