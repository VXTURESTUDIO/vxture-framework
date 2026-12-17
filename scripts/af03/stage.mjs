import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { assertSource, boundaryPolicy } from '../check-framework-boundaries.mjs';

export const root = resolve(import.meta.dirname, '../..');
export const hash = value => createHash('sha256').update(value).digest('hex');
export const normalize = value => value.replaceAll('\r\n', '\n');
export async function readPlan() { return JSON.parse(await readFile(resolve(import.meta.dirname, 'migration.json'), 'utf8')); }
export async function candidateDigest() {
  const entries = [];
  async function walk(path) {
    for (const item of (await readdir(path, { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name))) {
      const file = resolve(path, item.name);
      if (item.isDirectory()) await walk(file);
      else entries.push([relative(root, file).replaceAll('\\','/'), hash(await readFile(file))]);
    }
  }
  for (const path of ['packages/framework/src','packages/framework/styles','scripts/af03']) await walk(resolve(root,path));
  for (const path of ['package.json','pnpm-lock.yaml','framework-boundaries.json','scripts/check-framework-boundaries.mjs','scripts/pf05/fixture.mjs','scripts/pf01/helpers.mjs']) entries.push([path,hash(await readFile(resolve(root,path)))]);
  return hash(JSON.stringify(entries));
}
export function migrate(source, file) {
  let result = normalize(source);
  assert.equal(hash(result), file.sourceSha256, 'Migration source drift: ' + file.path);
  for (const edit of file.edits) {
    assert.equal(result.split(edit.before).length, 2, 'Migration target must be unique');
    result = result.replace(edit.before, edit.after);
  }
  assert.equal(hash(result), file.resultSha256, 'Migration result drift: ' + file.path);
  return result;
}
/** Only creates a fresh staging directory; never changes the production package. */
export async function stage() {
  const plan = await readPlan(), output = resolve(root, 'output/af03-candidate');
  await mkdir(output, { recursive: true });
  const directory = await mkdtemp(resolve(output, 'stage-'));
  await cp(resolve(root, 'packages/framework'), resolve(directory, 'packages/framework'), {
    recursive: true, filter: path => !/[\\/](?:node_modules|dist)(?:[\\/]|$)/.test(path) && !path.endsWith('.tsbuildinfo'),
  });
  for (const file of plan.files) {
    assert.ok(['packages/framework/src/shell/react.tsx', 'packages/framework/styles/shell.css'].includes(file.path));
    const source = execFileSync('git',['show',`994137e078e20c99ff5fa2acf5d8d92291b03de3:${file.path}`],{cwd:root,encoding:'utf8'});
    const result = migrate(source, file);
    if (file.path.endsWith('.tsx')) assertSource(boundaryPolicy.packages[0], result, resolve(root,file.path));
    await writeFile(resolve(directory, file.path), result);
  }
  return { directory, plan };
}
