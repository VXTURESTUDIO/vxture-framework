import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import ts from 'typescript';
import postcss from 'postcss';
import { root } from './pf01/helpers.mjs';

export function assertGateSource(source, css) {
  const ast = ts.createSourceFile('gates.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const buttons = [];
  const visit = node => {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText(ast) === 'Button') {
      const attributes = node.attributes.properties;
      const size = attributes.find(a => ts.isJsxAttribute(a) && a.name.getText(ast) === 'size');
      if (!source.slice(node.pos, node.end).includes('action.')) return ts.forEachChild(node, visit);
      assert.equal(size?.initializer?.text, 'xl', 'Gate action buttons must use DS xl');
      assert.ok(!attributes.some(a => ts.isJsxSpreadAttribute(a) || ['className', 'style'].includes(a.name.getText(ast))), 'No gate button geometry overrides');
      buttons.push(node);
    }
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && ['button', 'a'].includes(node.tagName.getText(ast))) {
      if (node.tagName.getText(ast) === 'button') assert.fail('Do not hand-build gate buttons');
      if (source.slice(node.pos, node.end).includes('action.href')) {
        const render = node.parent.parent;
        assert.ok(ts.isJsxAttribute(render) && render.name.getText(ast) === 'render');
        assert.equal(render.parent.parent.tagName.getText(ast), 'Button', 'Gate action links require DS Button');
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  assert.equal(buttons.length, 2);
  const tree = postcss.parse(css);
  tree.walkDecls(decl => {
    if (/^(font(?:-.+)?|line-height|letter-spacing)$/.test(decl.prop)) {
      assert.ok(!/[\d.](?:px|rem|em|vw)|clamp\(/.test(decl.value), 'Typography must use DS tokens');
      const remainder = decl.value.replace(/var\(--[a-z0-9-]+\)/g, '').replace(/[\s/]/g, '');
      assert.equal(remainder, '', 'Typography must use DS tokens');
    }
    const selector = decl.parent.selector ?? '';
    if (/vxf-gate-actions\s*[> :]/.test(selector)) assert.ok(['white-space', 'overflow-wrap'].includes(decl.prop), 'Gate actions cannot override DS visual geometry');
  });
  const blockingRecovery = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'GateRecovery')?.getText(ast);
  assert.ok(blockingRecovery?.includes('<Dialog open onOpenChange={() => {}}>') && blockingRecovery.includes('showCloseButton={false}'), 'Blocking recovery must prevent dismissal');
  assert.ok(source.includes('safePlaneGateHref(plane, props.brandHref') && source.includes('safeGateHref(link.href)'), 'Gate chrome requires safe destinations');
}
const source = await readFile(resolve(root, 'packages/framework/src/gates/react.tsx'), 'utf8');
const css = await readFile(resolve(root, 'packages/framework/styles/gates.css'), 'utf8');
assertGateSource(source, css);
for (const change of [
  () => assertGateSource(source.replaceAll('size="xl"', 'size="sm"'), css),
  () => assertGateSource(source.replace('size="xl"', 'size="xl" style={{height:24}}'), css),
  () => assertGateSource(source, css + '\n.vxf-gate-actions > *{font-size:9px}'),
  () => assertGateSource(source.replace('showCloseButton={false}', 'showCloseButton={true}'), css),
]) assert.throws(change, 'A broken gate source must fail the design contract');
console.log('Gate DS source contract and four negative controls passed.');
