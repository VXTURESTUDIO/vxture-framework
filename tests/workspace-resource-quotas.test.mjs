import assert from 'node:assert/strict';
import test from 'node:test';
import { parseWorkspaceResourceQuotas } from '../packages/framework-server/dist/platform/index.js';

test('workspace resources preserve zero and overuse, reject cross-scope and inconsistent totals', () => {
  const aiCredit = { configured: true, unlimited: false, unit: 'credits', measurement: 'counter', limit: 0, used: 0, remaining: 0 };
  const storage = { configured: true, unlimited: false, unit: 'bytes', measurement: 'gauge', limit: 1000, used: 1200, remaining: -200 };
  const snapshot = { workspace_id: 'current', aiCredit, storage };
  assert.deepEqual(parseWorkspaceResourceQuotas(snapshot, 'current'), {
    aiCredits: { limit: 0, remaining: 0 },
    storageBytes: { limit: 1000, remaining: -200 },
  });
  assert.throws(() => parseWorkspaceResourceQuotas(snapshot, 'other'), /unexpected scope/);
  assert.equal(parseWorkspaceResourceQuotas({ ...snapshot, aiCredit: { ...aiCredit, configured: false } }, 'current').aiCredits, null);
  assert.equal(parseWorkspaceResourceQuotas({ ...snapshot, storage: { ...storage, remaining: 0 } }, 'current').storageBytes, null);
  assert.equal(parseWorkspaceResourceQuotas({ ...snapshot, storage: { ...storage, unit: 'GB' } }, 'current').storageBytes, null);
});
