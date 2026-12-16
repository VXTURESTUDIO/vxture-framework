import test from 'node:test';
import assert from 'node:assert/strict';
import { createProductCatalog, validateShellDestinations } from '../packages/framework/dist/shell/index.js';

const page = (id, options = {}) => ({ id, label: id, description: 'Product page', icon: 'home', href: '/' + id, kind: 'overview', shell: 'workspace', ...options });
function definition() {
  return { plane: 'customer', homePageId: 'home', modules: [
    { id: 'work', label: 'Work', pages: [page('home', { kind: 'home', shell: 'home' }), page('records', { kind: 'collection' }), page('record', { kind: 'detail', parentId: 'records', navigation: false }), page('edit', { kind: 'edit', parentId: 'record', navigation: false, permissions: ['records.edit'] })] },
    { id: 'settings', label: 'Settings', permissions: ['settings.read'], pages: [page('settings', { aliases: ['/configuration'] })] },
    { id: 'planned', label: 'Planned', enabled: false, pages: [page('future')] },
  ] };
}

test('catalog projects one coherent navigation, route ancestry and page recipe without granting authority', () => {
  const catalog = createProductCatalog(definition()), view = catalog.project({ permissions: [] });
  assert.deepEqual(view.navigation.map(v => v.id), ['home', 'records']);
  assert.deepEqual(view.groups.flatMap(v => v.pages.map(p => p.id)), ['home', 'records']);
  assert.equal(view.resolve('/record?view=history#latest').id, 'record');
  assert.equal(view.active('/record').id, 'records');
  assert.deepEqual(view.ancestors('/record').map(v => v.id), ['records', 'record']);
  assert.equal(view.home.shell, 'home');
  for (const path of ['/edit', '/future', '/configuration', '/operations/record', '/unknown/record']) assert.equal(view.resolve(path), null);
  const editor = catalog.project({ permissions: ['settings.read', 'records.edit'] });
  assert.equal(editor.resolve('/configuration').id, 'settings');
  assert.equal(editor.active('/edit').id, 'records');
  assert.equal(editor.resolve('/edit').shell, 'workspace');
  assert.equal(editor.resolve('/future'), null);
  assert.equal(catalog.project({ permissions: ['settings.read'], disabledModules: ['settings'] }).resolve('/configuration'), null);
});

test('catalog never resolves child routes after a parent permission disappears and snapshots declarations', () => {
  const input = definition(); input.modules[0].pages[1].permissions = ['records.read'];
  const catalog = createProductCatalog(input);
  input.modules[0].pages[1].permissions.length = 0;
  input.modules[0].pages[1].href = '/changed';
  const denied = catalog.project({ permissions: ['records.edit'] });
  assert.equal(denied.resolve('/record'), null); assert.equal(denied.resolve('/edit'), null);
  assert.equal(catalog.project({ permissions: ['records.read'] }).resolve('/records').id, 'records');
  assert.equal(catalog.project({ permissions: ['records.read'] }).resolve('/changed'), null);
  assert.throws(() => catalog.project({ permissions: [], disabledModules: ['unknown'] }));
});

test('catalog rejects cross-plane, conflicting, orphaned and cyclic definitions at assembly', () => {
  const changes = [
    d => { d.modules[0].pages[1].href = '/operati%6fns/data'; },
    d => { d.modules[0].pages[1].href = '/api/access'; },
    d => { d.modules[0].pages[1].href = '/frame/gate'; },
    d => { d.modules[0].pages[1].href = '/records?scope=other'; },
    d => { d.modules[1].pages[0].aliases = ['/records']; },
    d => { d.modules[0].pages[2].parentId = 'missing'; },
    d => { d.modules[0].pages[2].parentId = 'settings'; },
    d => { d.modules[0].pages[2].navigation = true; },
    d => { d.modules[0].pages[2].parentId = 'edit'; },
    d => { d.modules[0].pages[1].shell = 'home'; },
    d => { d.modules[0].pages[0].shell = 'workspace'; },
    d => { d.modules[1].pages[0].id = 'records'; },
  ];
  for (const change of changes) { const input = definition(); change(input); assert.throws(() => createProductCatalog(input)); }
  const workforce = { plane: 'workforce', homePageId: 'operations-home', modules: [{ id: 'operations', label: 'Operations', pages: [page('operations-home', { href: '/operations/overview' })] }] };
  assert.equal(createProductCatalog(workforce).project({ permissions: [] }).resolve('/operations/overview').id, 'operations-home');
  workforce.modules[0].pages[0].href = '/overview'; assert.throws(() => createProductCatalog(workforce));
});

test('legacy shell navigation also rejects encoded plane escapes and all gate/API routes', () => {
  for (const href of ['/operati%6fns/data', '/api/operations/access', '/api/data', '/frame/access', '/frame/landing', '/%256fperations']) assert.throws(() => validateShellDestinations([{ id: 'entry', label: 'Entry', plane: 'customer', href }], 'customer'));
});
