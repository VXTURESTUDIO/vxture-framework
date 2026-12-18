async (page) => {
  const origin = 'http://127.0.0.1:4117';
  const checks = [], pageErrors = [], consoleErrors = [], httpErrors = [];
  const error = e => pageErrors.push(String(e));
  const log = m => { if (m.type() === 'error') consoleErrors.push(m.text()); };
  const response = r => { if (r.status() >= 400) httpErrors.push({ url: r.url(), status: r.status() }); };
  page.on('pageerror', error); page.on('console', log); page.on('response', response);
  try {
    await page.context().clearCookies();
    await page.goto(origin + '/frame/overview');
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    const catalog = await (await page.request.get(origin + '/__dev/page-catalog.json')).json();
    const scenes = await (await page.request.get(origin + '/__dev/catalog.json')).json();
    const routes = catalog.planes.flatMap(group => group.pages.map(p => ({ plane: group.plane, href: p.href, kind: p.kind, shell: p.shell })));
    routes.push(...scenes.scenes.filter(s => ['entry', 'gates'].includes(s.category)).map(s => ({ plane: s.plane, href: s.href, kind: 'public' })));
    for (const width of [1868, 390]) {
      await page.setViewportSize({ width, height: 893 });
      for (const route of routes) {
        const result = await page.goto(origin + route.href, { waitUntil: 'networkidle', timeout: 90000 });
        await page.locator(route.kind === 'public' ? '.vxf-gate-page' : '.vx-product-shell').waitFor({ timeout: 60000 });
        await page.evaluate(() => document.fonts.ready);
        const metrics = await page.evaluate(() => {
          const publicPage = document.querySelector('.vxf-gate-page'), shell = document.querySelector('.vx-product-shell');
          const root = publicPage ?? shell, header = root?.querySelector(':scope>header'), content = shell?.querySelector('.vx-shell-content');
          const card = publicPage?.querySelector('.vxf-gate-card');
          return { overflow: document.documentElement.scrollWidth > innerWidth, header: header?.getBoundingClientRect().height, footers: root?.querySelectorAll('footer').length, content: content?.getBoundingClientRect().width, card: card && { width: card.getBoundingClientRect().width, height: card.getBoundingClientRect().height }, title: document.title, favicon: document.querySelector('link[rel=icon]')?.getAttribute('href'), admin: !!root?.textContent.includes('ADMIN'), recipe: shell?.getAttribute('data-shell-recipe') };
        });
        const publicPage = route.kind === 'public';
        const passed = result.status() === 200 && !metrics.overflow && metrics.header === (publicPage ? 64 : 48) && metrics.footers === (publicPage ? 1 : 0) && (route.plane !== 'workforce' || metrics.admin) && (route.plane !== 'workforce' || metrics.favicon?.includes('admin'));
        checks.push({ ...route, width, status: result.status(), ...metrics, passed });
        if (!passed) throw Error('Page matrix failed: ' + JSON.stringify(checks.at(-1)));
        if (['/frame/overview', '/frame/landing', '/operations/frame/landing', '/operations/frame/integration', '/frame/work/edit'].includes(route.href)) await page.screenshot({ path: 'output/playwright/s6/' + route.href.slice(1).replaceAll('/', '-') + '-' + width + '.png' });
      }
    }
    return { scope: 'Source development host; sample data, no live platform', checks, pageErrors, consoleErrors, httpErrors, passed: !pageErrors.length && !consoleErrors.length && !httpErrors.length };
  } finally { page.off('pageerror', error); page.off('console', log); page.off('response', response); }
}
