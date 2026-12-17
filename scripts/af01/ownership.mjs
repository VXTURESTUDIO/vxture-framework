/**
 * Audit exact installed DS sources and the explicit ownership/migration ledger.
 * @package vxture-framework-workspace
 * @layer Shared
 * @category architecture
 * @author AI-Generated
 * @date 2026-12-01
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';

export const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const historicalDsEntry = require.resolve('@vxture/design-system-af01');
const dsRequire = createRequire(historicalDsEntry);
export const canonical = value => value.replaceAll('\r\n', '\n');
export const hash = value => createHash('sha256').update(canonical(value)).digest('hex');
export const ledgerFile = 'docs/30-design/93-af01-ownership.json';
export const figmaFile = 'docs/30-design/94-af01-figma.json';
const owners = {
  'panel-primitives': 'ds', 'scope-view': 'ds', 'account-view': 'ds', 'preference-view': 'ds',
  'toolbar-controls': 'ds', 'toolbar-recipe': 'app', 'navigation-view': 'ds', 'search-view': 'ds',
  'search-orchestration': 'app', launcher: 'ds', brand: 'ds', 'legal-footer': 'ds', gates: 'app',
  'dock-surface': 'ds', 'auxiliary-host': 'app', 'preferences-runtime': 'app', 'layout-primitives': 'ds',
  'product-policy': 'product',
};

export async function installedSources() {
  const sources = new Map(), versions = {};
  for (const name of ['@vxture/design-system', '@vxture/design-ui', '@vxture/design-tokens']) {
    const directory = dirname(name === '@vxture/design-system' ? historicalDsEntry : dsRequire.resolve(name));
    versions[name] = JSON.parse(await readFile(resolve(directory, '../package.json'), 'utf8')).version;
    for (const file of (await readdir(directory)).filter(f => f.endsWith('.mjs.map'))) {
      const map = JSON.parse(await readFile(resolve(directory, file), 'utf8'));
      for (let i = 0; i < map.sources.length; i++) {
        const path = map.sources[i].replace(/^\.\.\//, ''), text = map.sourcesContent?.[i];
        if (typeof text !== 'string') continue;
        const key = name + '/' + path;
        if (sources.has(key)) assert.equal(hash(sources.get(key)), hash(text), 'Conflicting packaged source-map entries');
        sources.set(key, canonical(text));
      }
    }
  }
  return { sources, versions };
}

export function inspect(source, filename = 'source.tsx') {
  const tree = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const imports = [], calls = [];
  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) imports.push(node.moduleSpecifier.text);
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(tree);
      if (/\b(?:fetch|readFontSizePreference|writeFontSizePreference|markAppReady|cookieDomainAttribute)$|\.(?:getItem|setItem|addEventListener|removeEventListener)$/.test(name)) calls.push({ name, line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1 });
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return { imports, calls, lines: source.split('\n').length };
}

export async function sourceText(entry, installed) {
  if (entry.kind === 'installed') {
    assert.ok(installed.sources.has(entry.id), `Missing exact packaged source: ${entry.id}`);
    return installed.sources.get(entry.id);
  }
  assert.equal(entry.kind, 'consumer');
  assert.ok(/^packages\/framework\/(?:src\/|styles\/)/.test(entry.id) && !entry.id.includes('..'), 'Consumer source must be in the audited package');
  // AF01 is immutable historical evidence. BM validates the current source separately.
  return canonical(execFileSync('git',['show',`994137e078e20c99ff5fa2acf5d8d92291b03de3:${entry.id}`],{cwd:root,encoding:'utf8'}));
}

export async function assertOwnership(ledger, figma, installed) {
  installed ??= await installedSources();
  assert.equal(ledger.schemaVersion, 1);
  assert.equal(ledger.scope, 'AF01 ownership audit; not DS migration or visual parity acceptance');
  assert.deepEqual(ledger.versions, installed.versions);
  assert.equal(ledger.auditStatus, 'complete');
  assert.equal(ledger.migrationStatus, 'planned');
  assert.equal(ledger.designHash, hash(JSON.stringify(figma)));
  assert.equal(figma.scope, 'Read-only Figma ownership evidence; not full token or responsive parity');
  assert.equal(figma.files.length, 2);
  assert.ok(figma.files.every(f => f.fileKey && f.pages.length > 0));
  const ids = new Set(), texts = new Map();
  for (const source of ledger.sources) {
    assert.ok(!ids.has(source.id), 'Duplicate source evidence'); ids.add(source.id);
    const text = await sourceText(source, installed);
    assert.equal(hash(text), source.sha256, `Ownership audit stale: ${source.id}`);
    assert.deepEqual(inspect(text, source.id), source.observed, 'Observed effects/imports must reflect actual source');
    texts.set(source.id, text);
  }
  assert.equal(ledger.sources.length, 17, 'Review source inventory explicitly before changing coverage');
  const rowIds = new Set();
  for (const row of ledger.patterns) {
    assert.ok(row.id && !rowIds.has(row.id)); rowIds.add(row.id);
    assert.ok(['ds', 'app', 'ai', 'product'].includes(row.owner));
    assert.equal(row.owner, owners[row.id], 'Ownership must follow the reviewed responsibility contract');
    for (const field of ['publicContract', 'hostOwns', 'compatibility', 'acceptance']) assert.ok(typeof row[field] === 'string' && row[field].length > 15, `Missing ${field}`);
    assert.ok(row.sources.length > 0 && row.sources.every(id => ids.has(id)), 'Ownership needs actual source evidence');
  }
  assert.equal(ledger.patterns.length, 18);
  assert.deepEqual([...rowIds].sort(), Object.keys(owners).sort());
  const gapIds = new Set();
  for (const gap of ledger.gaps) {
    assert.ok(gap.id && !gapIds.has(gap.id)); gapIds.add(gap.id);
    assert.ok(['ds', 'app', 'design'].includes(gap.currentOwner));
    assert.ok(['ds', 'app', 'product'].includes(gap.targetOwner));
    assert.equal(gap.status, 'planned', 'AF01 cannot claim unimplemented migrations');
    assert.equal(gap.batch, 'AF03');
    for (const field of ['finding', 'migration', 'acceptance']) assert.ok(typeof gap[field] === 'string' && gap[field].length > 25, `Gap lacks ${field}`);
    if (gap.source) {
      assert.ok(texts.has(gap.source));
      assert.ok(gap.anchors.length > 0);
      for (const anchor of gap.anchors) assert.ok(texts.get(gap.source).includes(anchor), 'Finding must cite actual source');
    } else assert.ok(gap.figmaNodes.length && gap.figmaNodes.every(id => JSON.stringify(figma).includes('"id":"' + id + '"')), 'Design finding must reference observed nodes');
  }
  assert.equal(ledger.gaps.length, 12);
  return { sources: ids.size, patterns: rowIds.size, gaps: gapIds.size };
}

export async function checkOwnership() {
  return assertOwnership(JSON.parse(await readFile(resolve(root, ledgerFile), 'utf8')), JSON.parse(await readFile(resolve(root, figmaFile), 'utf8')));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log('AF01 ownership/source/compatibility evidence passed:', await checkOwnership());
