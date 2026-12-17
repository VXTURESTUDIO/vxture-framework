/**
 * Enforce framework ownership independently of package maturity.
 * @package vxture-framework-workspace
 * @layer Shared
 * @category architecture
 * @author AI-Generated
 * @date 2026-12-01
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, relative, isAbsolute, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const legacy = '@vxturestudio/product-framework';
export const boundaryPolicy = JSON.parse(await readFile(resolve(root, 'framework-boundaries.json'), 'utf8'));
const inside = (parent, child) => { const path = relative(parent, child); return path === '' || (!path.startsWith('..') && !isAbsolute(path)); };

export function assertImport(owner, specifier, file = resolve(root, owner.directory, 'src/index.ts')) {
  if (owner.maturity === 'contracts-only' || owner.name === '@vxturestudio/ai-framework' && !/[\\/]src[\\/]react[\\/]/.test(file)) assert.ok(specifier.startsWith('.') || specifier === owner.name || specifier === owner.name + '/contracts', 'Pure contracts cannot import UI, transport or infrastructure dependencies');
  assert.ok(!specifier.startsWith(legacy), 'Legacy package name is forbidden in active code');
  if (specifier.startsWith('@vxturestudio/')) {
    const self = specifier === owner.name || specifier.startsWith(owner.name + '/');
    assert.ok(self || owner.allowedInternal.includes(specifier), `${owner.name} cannot import ${specifier}`);
  }
  if (owner.kind === 'server') {
    assert.ok(!/^(?:react(?:-dom)?|@vxture\/design-[^/]+)(?:\/|$)/.test(specifier), 'Server cannot depend on React or DS');
  } else {
    assert.ok(!/^(?:node:|jose(?:\/|$)|redis(?:\/|$)|ioredis(?:\/|$))/.test(specifier), 'Browser framework cannot import server infrastructure');
  }
  if (specifier.startsWith('.')) assert.ok(inside(resolve(root, owner.directory), resolve(dirname(file), specifier)), 'Relative import escapes package boundary');
  assert.ok(!specifier.startsWith('/') && !/^[A-Za-z]:/.test(specifier), 'Absolute source imports are forbidden');
}

export function assertSource(owner, source, file = resolve(root, owner.directory, 'src/index.ts')) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  function visit(node) {
    let target;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) target = node.moduleSpecifier;
    if (ts.isImportTypeNode(node)) target = ts.isLiteralTypeNode(node.argument) ? node.argument.literal : node.argument;
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) {
      assert.equal(node.arguments.length, 1, 'Dynamic module loading must have one literal target');
      target = node.arguments[0];
      assert.ok(target && ts.isStringLiteralLike(target), 'Computed module loading bypasses boundary checks');
    }
    if (target) { assert.ok(ts.isStringLiteralLike(target), 'Module target must be literal'); assertImport(owner, target.text, file); }
    ts.forEachChild(node, visit);
  }
  visit(tree);
}

export async function assertWorkspace() {
  assert.equal(boundaryPolicy.schemaVersion, 1);
  const directories = await readdir(resolve(root, 'packages'));
  assert.deepEqual(directories.sort(), boundaryPolicy.packages.filter(p => p.state === 'implemented-private').map(p => p.directory.split('/').at(-1)).sort(), 'Package inventory must match implemented state');
  for (const owner of boundaryPolicy.packages.filter(p => p.state === 'implemented-private')) {
    const manifest = JSON.parse(await readFile(resolve(root, owner.directory, 'package.json'), 'utf8'));
    assert.equal(manifest.name, owner.name);
    for (const group of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      for (const name of Object.keys(manifest[group] ?? {})) {
        // The server dependency declares the package; source imports still require an allowlisted pure entry.
        if (owner.allowedInternal.some(entry => entry.startsWith(name + '/'))) continue;
        assertImport(owner, name, owner.maturity === 'controlled-ui' ? resolve(root, owner.directory, 'src/react/index.tsx') : undefined);
      }
    }
    async function walk(directory) {
      for (const item of await readdir(directory, { withFileTypes: true })) {
        const path = resolve(directory, item.name);
        if (item.isDirectory()) await walk(path);
        else if (/\.[cm]?tsx?$/.test(item.name)) assertSource(owner, await readFile(path, 'utf8'), path);
      }
    }
    await walk(resolve(root, owner.directory, 'src'));
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await assertWorkspace();
  console.log('App/AI package inventory, source imports and server/browser boundaries passed.');
}
