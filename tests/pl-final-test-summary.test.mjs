import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyTestSummaries } from '../scripts/pl-final/test-summary.mjs';

const source = tests => [
  'TAP version 13', `# tests ${tests}`, `# pass ${tests}`,
  '# fail 0', '# cancelled 0', '# skipped 0', '# todo 0',
].join('\n');
const react = count => `      Tests  ${count} passed (${count})\n`;

test('engineering evidence accepts a complete suite at or above the baseline', () => {
  assert.deepEqual(verifyTestSummaries(source(284), react(23)), { source: 284, react: 23 });
  assert.deepEqual(verifyTestSummaries(source(416), react(62)), { source: 416, react: 62 });
});

test('engineering evidence rejects truncated, reduced or unsuccessful test summaries', () => {
  for (const invalid of [
    '', source(283), source(416).replace('# pass 416', '# pass 415'),
    source(416).replace('# fail 0', '# fail 1'), source(416).replace('# skipped 0', '# skipped 1'),
  ]) assert.throws(() => verifyTestSummaries(invalid, react(62)));
  for (const invalid of [
    '', react(22), 'Tests 61 passed (62)', 'Tests 1 failed | 61 passed (62)',
    react(62) + 'Unhandled Errors 1 error',
  ]) assert.throws(() => verifyTestSummaries(source(416), invalid));
});
