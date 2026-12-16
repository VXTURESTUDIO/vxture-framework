import test from 'node:test';
import assert from 'node:assert/strict';
import { shellRecipe, nextShellPanel, shellAuxiliaryPlacement } from '../packages/framework/dist/shell/index.js';

test('public, home, workspace and focus recipes keep legal chrome and navigation ownership', () => {
  assert.deepEqual(shellRecipe('public'), { recipe: 'public', header: 'public', headerSize: 'xl', footer: true, sidebar: false, content: 'flow' });
  for (const kind of ['home', 'workspace', 'page', 'full', 'focus']) {
    const recipe = shellRecipe(kind);
    assert.equal(recipe.headerSize, 'md'); assert.equal(recipe.footer, false);
    assert.equal(recipe.sidebar, kind === 'workspace'); assert.equal(recipe.content, kind === 'focus' || kind === 'full' ? 'canvas' : 'flow');
  }
  assert.throws(() => shellRecipe('unknown'));
});

test('late close notifications cannot dismiss another header panel and blocking rejects all opens', () => {
  let panel = nextShellPanel(null, 'scope', true);
  panel = nextShellPanel(panel, 'account', true);
  assert.equal(nextShellPanel(panel, 'scope', false), 'account');
  for (const key of ['launcher', 'scope', 'account', 'locale', 'navigation', 'search']) assert.equal(nextShellPanel(panel, key, true, true), null);
  assert.equal(nextShellPanel(panel, 'account', false), null);
});

test('persistent progress always retains its dock and auxiliary never compresses the main region below budget', () => {
  const budget = { requested: 'dock', inspector: false, available: 1440, panelWidth: 448, minimumMain: 640 };
  assert.equal(shellAuxiliaryPlacement(budget), 'dock');
  assert.equal(shellAuxiliaryPlacement({ ...budget, inspector: true }), 'drawer');
  assert.equal(shellAuxiliaryPlacement({ ...budget, available: 1087 }), 'drawer');
  assert.equal(shellAuxiliaryPlacement({ ...budget, available: 1088 }), 'dock');
  assert.equal(shellAuxiliaryPlacement({ ...budget, requested: 'page', inspector: true }), 'page');
  assert.throws(() => shellAuxiliaryPlacement({ ...budget, available: NaN }));
});

test('auxiliary width falls back wide to narrow before overlay and preserves a mandatory inspector',async()=>{const {shellAuxiliaryLayout}=await import('../packages/framework/dist/shell/index.js');const budget={requested:'dock',width:'wide',inspector:false,available:1200,narrowWidth:448,wideWidth:672,minimumMain:640};assert.deepEqual(shellAuxiliaryLayout(budget),{presentation:'dock',width:'narrow',reason:'narrow-fit'});assert.equal(shellAuxiliaryLayout({...budget,available:900}).presentation,'drawer');assert.equal(shellAuxiliaryLayout({...budget,requested:'embedded',available:1200}).presentation,'embedded');assert.equal(shellAuxiliaryLayout({...budget,requested:'embedded',available:900}).presentation,'page');assert.equal(shellAuxiliaryLayout({...budget,inspector:true,preserveInspector:true}).presentation,'page');});
