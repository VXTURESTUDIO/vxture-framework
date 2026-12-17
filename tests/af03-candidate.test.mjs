import test from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root, hash, readPlan, migrate } from '../scripts/af03/stage.mjs';

test('AF03 pending migration is deterministic and rejects source/edit/result drift', async () => {
  const plan = await readPlan();
  assert.match(plan.dsCommit, /^[a-f0-9]{40}$/);
  assert.equal(plan.files.length, 2);
  for (const file of plan.files) {
    // AF03 plan validates its immutable source; BM owns the current candidate.
    const source = execFileSync('git',['show',`994137e078e20c99ff5fa2acf5d8d92291b03de3:${file.path}`],{cwd:root,encoding:'utf8'});
    assert.equal(hash(migrate(source, file)), file.resultSha256);
    assert.throws(() => migrate(source + '\n', file), /source drift/);
    assert.throws(() => migrate(source, { ...file, edits: [{ before: 'not-a-target', after: '' }] }), /unique/);
    assert.throws(() => migrate(source, { ...file, resultSha256: '0'.repeat(64) }), /result drift/);
  }
});
