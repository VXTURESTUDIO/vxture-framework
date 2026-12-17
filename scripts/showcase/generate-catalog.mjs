import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { createHash } from 'node:crypto';
import { workspaceRoot, designRoot } from './source-config.mjs';

// Source conversion for catalog generation only; no app build or checks.
async function loadSource(path, substitutions = {}) {
  let code = ts.transpileModule(await readFile(resolve(workspaceRoot, path), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  for (const [from, to] of Object.entries(substitutions)) code = code.replaceAll(from, to);
  return 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
}
export async function generateShowcaseCatalog() {
  const planes = await loadSource('packages/framework/src/contracts/planes.ts');
  const pageCatalog = await loadSource('packages/framework/src/shell/catalog.ts', { '../contracts/index.js': planes });
  const registry = await import(await loadSource('tools/dev-showcase/src/frame-registry.ts', { '@vxturestudio/app-framework/shell': pageCatalog }));
  const copy = await loadSource('packages/framework/src/gates/copy.ts');
  const access = await loadSource('packages/framework/src/contracts/access.ts');
  const gates = await import(await loadSource('packages/framework/src/gates/index.ts', { './copy.js': copy, '../contracts/access.js': access, '../contracts/planes.js': planes }));
  const scenes = [];
  const add = (plane, category, id, label, href, kind = 'page', status = '\u7ed3\u6784\u9884\u89c8 \xb7 \u5f85\u786e\u8ba4') =>
    scenes.push({ id: plane + ':' + id, plane, category, label, href, kind, status });
  for (const plane of ['customer', 'workforce']) {
    const prefix = registry.framePrefix(plane);
    add(plane, 'entry', 'landing', '\u516c\u5171\u5165\u53e3', prefix + '/landing');
    add(plane, 'flow', 'access', '\u5165\u53e3\u51c6\u5165\u6d41\u7a0b', prefix + '/access', 'flow', '\u672c\u5730\u6837\u672c \xb7 \u975e\u771f\u5b9e\u8ba4\u8bc1');
    if (plane === 'customer') {
      add(plane, 'pages', 'home', '\u4ea7\u54c1\u9996\u9875', prefix + '/overview', 'page', '\u56fa\u5b9a\u72ec\u7acb\u9875\u9762 \xb7 \u65e0\u4fa7\u680f\u5bfc\u822a');
      scenes.at(-1).routePrefixes = [prefix + '/overview'];
    }
    add(plane, 'pages', 'application', plane === 'customer' ? '\u7528\u6237\u4e1a\u52a1\u5916\u58f3' : '\u4ea7\u54c1\u8fd0\u8425\u5916\u58f3', prefix + (plane === 'customer' ? '/work' : '/overview'), 'page', '\u677f\u5757\u5185\u4f7f\u7528\u4fa7\u680f\u3001Launcher\u6216Tab\u5207\u6362');
    scenes.at(-1).routePrefixes = registry.frameProjection(plane).pages.filter(entry => plane !== 'customer' || entry.id !== 'overview').flatMap(entry => [entry.href, ...entry.aliases]);
    scenes.at(-1).routePrefixes = scenes.at(-1).routePrefixes.filter(href => ![prefix + '/shell-page', prefix + '/shell-full'].includes(href));
    scenes.at(-1).label = '\u5bfc\u822a\u5916\u58f3';
    scenes.at(-1).status = '\u5e26\u4fa7\u680f\u5bfc\u822a \xb7 \u5185\u5bb9\u533a\u4e09\u6863\u5bbd\u5ea6';
    add(plane, 'pages', 'shell-page', '\u65e0\u5bfc\u9650\u5bbd', prefix + '/shell-page', 'page', '\u65e0\u4fa7\u680f\u5bfc\u822a \xb7 \u9ed8\u8ba4\u5916\u68461536 \xb7 \u4e09\u6863\u5bbd\u5ea6');
    add(plane, 'pages', 'shell-full', '\u65e0\u5bfc\u5168\u5bbd', prefix + '/shell-full', 'page', '\u65e0\u4fa7\u680f\u5bfc\u822a \xb7 \u94fa\u6ee1\u4e3b\u5185\u5bb9\u533a');
    if (plane === 'workforce') for (const entry of registry.layouts) add(plane, 'layouts', entry.id, entry.label, prefix + '/' + entry.id);
    add(plane, 'layouts', 'shell-lab', '\u5916\u58f3\u4e0e\u9762\u677f', prefix + '/shell-lab', 'page', '\u672c\u5730\u4ea4\u4e92\u4e0e\u6062\u590d\u6837\u672c');
    const states = plane === 'customer' ? gates.CUSTOMER_GATE_STATES : gates.WORKFORCE_GATE_STATES;
    for (const state of states) add(plane, 'gates', 'gate-' + state, gates.resolveGate({ plane, state }, 'zh-CN').title, prefix + '/gate?state=' + state, 'state', '\u95e8\u7981\u72b6\u6001\u6837\u672c');
    const legacyPrefix = plane === 'customer' ? '' : '/operations';
    add(plane, 'legacy', 'legacy-shell', '\u5386\u53f2\u5916\u58f3\u6837\u4f8b', legacyPrefix + '/shell' + (plane === 'customer' ? '?plane=customer' : ''), 'reference', '\u677f\u5757\u5185\u4f7f\u7528Header\u5bfc\u822a\u5207\u6362');
    scenes.at(-1).routePrefixes = ['overview','shell','gates','resources','writes','integration'].map(id => legacyPrefix + '/' + id);
  }
  for (const [id, label, href] of [['components', '\u901a\u7528\u9875\u9762\u7ec4\u4ef6', '/components'], ['ai', 'AI\u5bf9\u8bdd\u6837\u4f8b', '/ai'], ['ai-server', 'AI\u6267\u884c\u6837\u4f8b', '/ai-server'], ['plan', '\u67b6\u6784\u4e0e\u6279\u6b21\u53f0\u8d26', '/framework-architecture.html']]) add('shared', 'tools', id, label, href, 'reference', '\u5f00\u53d1\u53c2\u8003');
  const catalog = { schemaVersion: 1, summary: {
    pageEntries: scenes.filter(s => s.kind === 'page').length,
    gateStates: scenes.filter(s => s.kind === 'state').length,
    processEntries: scenes.filter(s => s.kind === 'flow').length,
    referenceEntries: scenes.filter(s => s.kind === 'reference').length,
  }, scenes };
  const publicDir = resolve(workspaceRoot, 'examples/developer-site/public/__dev');
  await mkdir(publicDir, { recursive: true });
  await writeFile(resolve(publicDir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
  await writeFile(resolve(publicDir, 'page-catalog.json'), JSON.stringify({ schemaVersion: 1, scope: 'Development display declarations, never authorization', planes: ['customer', 'workforce'].map(plane => {
    const projection = registry.frameProjection(plane);
    return { plane, homePageId: projection.home?.id ?? null, pages: projection.pages, groups: projection.groups.map(group => ({ id: group.id, label: group.label, pageIds: group.pages.map(page => page.id) })) };
  }) }, null, 2) + '\n');
  await copyFile(resolve(workspaceRoot, 'tools/dev-showcase/browser/navigator.js'), resolve(publicDir, 'navigator.js'));
  const identityDir = resolve(publicDir, 'identity');
  await mkdir(identityDir, { recursive: true });
  const assets = [];
  for (const [plane, name] of [['customer', 'favicon-products.ico'], ['workforce', 'favicon-admin.ico']]) {
    const source = 'packages/design-system/assets/brand/platform/' + name;
    await copyFile(resolve(designRoot, source), resolve(identityDir, name));
    assets.push({ plane, source, file: name, sha256: createHash('sha256').update(await readFile(resolve(designRoot, source))).digest('hex') });
  }
  await writeFile(resolve(identityDir, 'manifest.json'), JSON.stringify({ generatedFrom: '@vxture/design-system/assets', assets }, null, 2) + '\n');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await generateShowcaseCatalog();
