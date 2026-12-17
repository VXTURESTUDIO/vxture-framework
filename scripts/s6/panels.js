async (page) => {
  const origin = 'http://127.0.0.1:4117', errors = [], checks = [], panels = [], views = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
  await page.setViewportSize({ width: 1868, height: 893 });
  const go = path => page.goto(origin + path, { waitUntil: 'networkidle', timeout: 60000 });
  const settle = async () => {
    await page.evaluate(async () => {
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      await frame(); await frame();
      const finite = document.getAnimations().filter(animation => Number.isFinite(Number(animation.effect?.getTiming().iterations)));
      await Promise.all(finite.map(animation => animation.finished.catch(() => {})));
      await frame(); await frame();
    });
  };
  const close = async () => { await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'hidden' }).catch(() => {}); };
  for (const [plane, routes] of [['customer', ['/frame/overview', '/frame/work', '/frame/settings', '/frame/focus']], ['workforce', ['/operations/frame/overview', '/operations/frame/integration', '/operations/frame/integration/verification?workbench=quota&check=c3.reserve', '/operations/frame/focus']]]) {
    const baseline = {};
    for (const path of routes) {
      await go(path); await page.locator('.vx-product-shell').waitFor();
      const metrics = await page.evaluate(() => { const shell = document.querySelector('.vx-product-shell'), header = shell.querySelector('header'); return { recipe: shell.dataset.shellRecipe, plane: shell.dataset.plane, header: header.getBoundingClientRect().height, footer: !!shell.querySelector('footer'), sidebar: !!shell.querySelector('.vx-shell-body nav'), overflow: document.documentElement.scrollWidth > innerWidth }; });
      views.push({ path, ...metrics, passed: metrics.plane === plane && metrics.header === 48 && !metrics.footer && !metrics.overflow && (!path.includes('/focus') && !path.endsWith('/frame/overview') || (plane !== 'customer' && !path.includes('/focus')) || !metrics.sidebar) });
      for (const [key, name] of [['launcher', '\u529f\u80fd Launcher'], ['scope', '\u5f53\u524d\u8303\u56f4'], ['account', '\u8d26\u53f7\u83dc\u5355'], ['locale', '\u8bed\u8a00'], ['search', '\u641c\u7d22\u7ed3\u679c']]) {
        await page.getByRole('button', { name, exact: true }).click();
        const dialog = page.getByRole('dialog'); await dialog.waitFor(); await settle();
        const value = { text: await dialog.innerText(), box: await dialog.boundingBox() };
        if (!baseline[key]) baseline[key] = value;
        const same = value.text === baseline[key].text && Math.abs(value.box.y - baseline[key].box.y) < 1 && Math.abs(value.box.width - baseline[key].box.width) < 1;
        panels.push({ plane, path, key, ...value, passed: same && await page.getByRole('dialog').count() === 1 });
        await close();
      }
    }
  }
  await go('/frame/shell-lab');
  await page.getByRole('button', { name: '\u5f53\u524d\u8303\u56f4', exact: true }).click();
  await settle();
  const before = await page.getByRole('dialog').boundingBox();
  await page.getByRole('button', { name: '\u5207\u6362\u79df\u6237', exact: true }).click();
  await settle();
  const after = await page.getByRole('dialog').boundingBox();
  checks.push({ id: 'inline-scope-page', passed: await page.getByRole('dialog').count() === 1 && Math.abs(before.x - after.x) < 1 && Math.abs(before.y - after.y) < 1 && Math.abs(before.width - after.width) < 1 && await page.getByRole('button', { name: '\u8fd4\u56de', exact: true }).evaluate(el => el === document.activeElement) });
  await page.screenshot({ path: 'output/playwright/s6/panels-scope-subpage.png' });
  await page.getByRole('button', { name: '\u8fd4\u56de', exact: true }).click(); await close();
  await page.getByRole('button', { name: '\u8d26\u53f7\u83dc\u5355', exact: true }).click();
  await page.getByRole('button', { name: '\u5207\u6362\u79df\u6237', exact: true }).click();
  checks.push({ id: 'inline-account-scope', passed: await page.getByRole('dialog').count() === 1 && await page.getByRole('heading', { name: '\u5207\u6362\u79df\u6237', exact: true }).isVisible() }); await close();
  await page.getByRole('button', { name: '\u5f53\u524d\u8303\u56f4', exact: true }).click(); await settle();
  await page.keyboard.press('Control+k'); await settle();
  checks.push({ id: 'shortcut-replaces-open-panel', passed: await page.getByRole('dialog').count() === 1 && await page.getByRole('dialog', { name: '\u641c\u7d22\u7ed3\u679c', exact: true }).isVisible() }); await close();
  const mainDraft = page.getByRole('textbox', { name: '\u9875\u9762\u8349\u7a3f', exact: true });
  await mainDraft.fill('S6 retained main draft');
  await page.getByRole('button', { name: '\u6a21\u62df\u4f1a\u8bdd\u6062\u590d', exact: true }).click();
  await page.keyboard.press('Escape');
  checks.push({ id: 'recovery-not-dismissible', passed: await page.getByRole('dialog').count() === 1 && !await mainDraft.isVisible() && await page.getByRole('button', { name: 'Close', exact: true }).count() === 0 });
  await page.screenshot({ path: 'output/playwright/s6/panels-recovery.png' });
  await page.getByRole('button', { name: '\u91cd\u65b0\u68c0\u67e5', exact: true }).click();
  checks.push({ id: 'same-scope-draft', passed: await mainDraft.inputValue() === 'S6 retained main draft' });
  await page.getByRole('button', { name: '\u5207\u6362\u6837\u672c\u8303\u56f4', exact: true }).click();
  checks.push({ id: 'changed-scope-clears-draft', passed: await mainDraft.inputValue() === '' });
  await page.getByRole('button', { name: '\u6253\u5f00\u8f85\u52a9\u533a', exact: true }).click();
  const auxiliary = page.getByRole('textbox', { name: '\u8f85\u52a9\u8349\u7a3f', exact: true }); await auxiliary.fill('S6 retained auxiliary draft');
  checks.push({ id: 'wide-dock', passed: await page.locator('.vx-auxiliary-host[data-open=true]').getAttribute('data-presentation') === 'dock' && await page.getByRole('dialog').count() === 0 });
  await page.screenshot({ path: 'output/playwright/s6/panels-dock.png' });
  await page.setViewportSize({ width: 1024, height: 893 }); await page.getByRole('dialog').waitFor(); await settle();
  const drawerBox = await page.getByRole('dialog').boundingBox();
  checks.push({ id: 'budget-to-right-drawer', passed: Math.abs(drawerBox.x + drawerBox.width - 1024) < 1 && Math.abs(drawerBox.width - 448) < 1 && await auxiliary.inputValue() === 'S6 retained auxiliary draft' });
  await page.getByRole('button', { name: '\u5173\u95ed\u8f85\u52a9\u533a', exact: true }).click();
  await page.setViewportSize({ width: 1868, height: 893 });
  await page.getByRole('combobox', { name: '\u8f85\u52a9\u5bb9\u5668', exact: true }).selectOption('page');
  await page.getByRole('button', { name: '\u6253\u5f00\u8f85\u52a9\u533a', exact: true }).click();
  checks.push({ id: 'auxiliary-page-retains-draft', passed: await auxiliary.inputValue() === 'S6 retained auxiliary draft' && !await mainDraft.isVisible() });
  await page.getByRole('button', { name: '\u5173\u95ed\u8f85\u52a9\u533a', exact: true }).click();
  await go('/operations/frame/shell-lab?inspector=1');
  await page.getByRole('complementary', { name: '\u4efb\u52a1\u8fdb\u5c55', exact: true }).waitFor();
  const inspectorHeader = await page.locator('.vx-shell-inspector header').boundingBox();
  await page.getByRole('button', { name: '\u6253\u5f00\u8f85\u52a9\u533a', exact: true }).click(); await page.getByRole('dialog').waitFor();
  await settle();
  checks.push({ id: 'persistent-inspector-priority', passed: inspectorHeader.height === 56 && await page.locator('.vx-shell-inspector aside').count() === 1 && await page.locator('.vx-auxiliary-host[data-open=true]').getAttribute('data-presentation') === 'drawer' });
  await page.screenshot({ path: 'output/playwright/s6/panels-inspector-and-drawer.png' }); await close();
  for (const width of [1868, 390]) for (const prefix of ['/frame', '/operations/frame']) for (const suffix of ['/landing', '/shell-lab', '/focus', '/shell-lab?inspector=1']) {
    await page.setViewportSize({ width, height: 893 }); await go(prefix + suffix);
    const geometry = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth, header: document.querySelector('header').getBoundingClientRect().height, footer: document.querySelector('footer')?.getBoundingClientRect().height ?? 0 }));
    checks.push({ id: 'geometry-' + width + prefix + suffix, ...geometry, passed: !geometry.overflow && geometry.header === (suffix === '/landing' ? 64 : 48) && geometry.footer === (suffix === '/landing' ? 48 : 0) });
  }
  return { checks, panels, views, errors, passed: checks.every(c => c.passed) && panels.every(c => c.passed) && views.every(c => c.passed) && !errors.length };
}
