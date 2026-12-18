import assert from 'node:assert/strict';

export function verifyTestSummaries(source, react) {
  const plain = value => value.replace(/\x1B\[[0-9;]*m/g, '');
  const totals = new Map();
  for (const [, label, value] of plain(source).matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)\r?$/gm)) {
    assert.ok(!totals.has(label), 'Multiple source test summaries');
    totals.set(label, Number(value));
  }
  const tests = totals.get('tests');
  // Preserve the minimum breadth of the original acceptance while allowing new tests.
  assert.ok(tests >= 284, 'Source test summary is missing or below the acceptance baseline');
  assert.equal(totals.get('pass'), tests, 'Source suite did not pass in full');
  for (const label of ['fail', 'cancelled', 'skipped', 'todo']) {
    assert.equal(totals.get(label), 0, 'Incomplete source suite: ' + label);
  }

  const report = plain(react);
  const result = /^\s*Tests\s+(\d+) passed\s+\((\d+)\)[ \t]*\r?$/m.exec(report);
  assert.ok(result && Number(result[1]) >= 23 && result[1] === result[2], 'React suite did not pass in full');
  assert.doesNotMatch(report, /Unhandled Errors|[1-9]\d* failed/);
  return { source: tests, react: Number(result[1]) };
}
