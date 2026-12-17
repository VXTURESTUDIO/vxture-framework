import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScopeCoordinator } from '../packages/framework/dist/client/index.js';

test('scope changes abort old work and reject late responses, including ABA transitions', () => {
  const coordinator = createScopeCoordinator();
  const first = coordinator.enter('scope-a');
  const pending = new AbortController();
  coordinator.track(pending);
  coordinator.enter('scope-b');
  const third = coordinator.enter('scope-a');
  assert.equal(pending.signal.aborted, true);
  assert.equal(coordinator.isCurrent(first), false);
  assert.equal(coordinator.isCurrent({ ...third }), false);
  assert.equal(coordinator.isCurrent(third), true);
});
test('separate providers never cancel each other; cleanup invalidates a lease', () => {
  const a = createScopeCoordinator(), b = createScopeCoordinator();
  const lease = b.enter('same-display-scope');
  a.enter('same-display-scope');
  const request = new AbortController();
  b.track(request);
  a.dispose();
  assert.equal(request.signal.aborted, false);
  assert.equal(b.isCurrent(lease), true);
  b.clear();
  assert.equal(request.signal.aborted, true);
  assert.equal(b.isCurrent(lease), false);
  b.dispose();
  assert.throws(() => b.enter('scope'), /disposed/);
});
