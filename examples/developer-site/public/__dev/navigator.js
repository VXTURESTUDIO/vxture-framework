(() => {
  'use strict';
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
  if (document.getElementById('vxf-dev-navigator')) return;
  const host = document.createElement('div');
  host.id = 'vxf-dev-navigator';
  // Only this overlay owns these styles; no product CSS, scroll lock or backdrop.
  host.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9000;pointer-events:none;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{all:initial;font:14px/1.5 system-ui,"Microsoft YaHei",sans-serif;color:#26354b;color-scheme:light}
    :host([hidden]){display:none!important}
    *{box-sizing:border-box}button,input,select,a{font:inherit}button,select{cursor:pointer}
    button,input,select{border:1px solid #dce4ef;border-radius:6px;background:#fff;color:#304968}
    button{min-height:32px;padding:4px 10px}button:hover,a:hover{background:#edf4ff}button:disabled{opacity:.4;cursor:default}
    button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid #557be7;outline-offset:2px}
    a{color:#304968;text-decoration:none}small,.muted{font-size:12px;color:#7c899d}
    .dock{pointer-events:auto;display:flex;align-items:center;gap:6px;width:max-content}
    .toggle{width:32px;height:32px;padding:0;border-radius:8px;box-shadow:0 2px 10px #193b5b16;display:grid;place-items:center}
    .panel{pointer-events:auto;position:absolute;left:0;bottom:42px;width:384px;max-height:calc(100dvh - 80px);display:flex;flex-direction:column;overflow:hidden;background:#fff;border:1px solid #dce4ef;border-radius:12px;box-shadow:0 12px 40px #193b5b24}
    [hidden]{display:none!important}.head,.controls,.footer{padding:12px 16px}.head{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid #edf0f5}
    .head strong{font-size:16px}.head button{padding:0;width:32px}.controls{display:grid;gap:8px;border-bottom:1px solid #edf0f5}
    .pinned{padding:8px;border-bottom:1px solid #edf0f5;flex:none}.pinned:empty{display:none}
    .row{display:flex;gap:8px;align-items:center}.row>*{min-width:0;flex:1}.row .tight{flex:0 0 auto}select,input{width:100%;height:32px;padding:4px 8px}
    .list{padding:8px;overflow-y:auto;overscroll-behavior:contain;min-height:0}.group{margin:4px 0 12px}.group-title,summary{padding:4px 8px;color:#7c899d;font-size:12px}.group-title{display:flex;justify-content:space-between}summary{cursor:pointer}
    .scene{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;border-radius:6px}.scene[aria-current=page]{background:#edf3ff;color:#315bd8}.scene small{display:block}.scene .mark{flex:none;font-size:12px;color:#72869c}
    .footer{display:grid;gap:10px;border-top:1px solid #edf0f5}.current{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:#7c899d}.status{font-size:12px;color:#7c899d;min-height:18px}.empty{padding:20px 8px;text-align:center;color:#7c899d}
  </style>
  <section class="panel" id="panel" aria-label="Framework\u5f00\u53d1\u5bfc\u822a" hidden>
    <header class="head"><strong>Framework \u5f00\u53d1\u5bfc\u822a</strong><button data-action="close" aria-label="\u6536\u8d77\u9762\u677f">\xd7</button></header>
    <nav class="pinned" id="pinned" aria-label="\u56fa\u5b9a\u5165\u53e3"></nav>
    <div class="controls">
      <div class="row"><select id="plane" aria-label="\u5207\u6362\u5c55\u793a\u7aef"><option value="customer">\u7528\u6237\u7aef</option><option value="workforce">\u8fd0\u8425\u7aef</option></select><select id="category" aria-label="\u9875\u9762\u5206\u7c7b"><option value="all">\u5168\u90e8\u5206\u7c7b</option><option value="entry">\u516c\u5171\u5165\u53e3</option><option value="gates">\u95e8\u7981\u72b6\u6001</option><option value="standalone">\u72ec\u7acb\u9875\u9762</option><option value="pages">\u5e94\u7528\u5916\u58f3</option><option value="layouts">\u5e03\u5c40\u6837\u4f8b</option><option value="flow">\u5165\u53e3\u6d41\u7a0b</option><option value="legacy">\u5386\u53f2\u6837\u4f8b</option><option value="tools">\u516c\u5171\u53c2\u8003</option></select></div>
      <input id="search" type="search" placeholder="\u641c\u7d22\u677f\u5757\u3001\u72ec\u7acb\u573a\u666f\u6216\u8def\u5f84" aria-label="\u641c\u7d22\u9875\u9762">
      <div class="muted" id="summary">\u6b63\u5728\u8bfb\u53d6\u9875\u9762\u76ee\u5f55\u2026</div>
    </div>
    <nav class="list" id="list" aria-label="\u677f\u5757\u5207\u6362"></nav>
    <footer class="footer">
      <div class="current" id="current"></div>
      <div class="row"><button id="previous" data-action="previous">\u2190 \u4e0a\u4e00\u9879</button><button id="next" data-action="next">\u4e0b\u4e00\u9879 \u2192</button></div>
      <div class="row"><label class="muted tight" for="feedback">\u5f53\u524d\u573a\u666f</label><select id="feedback"><option value="unreviewed">\u672a\u67e5\u770b</option><option value="changes">\u5f85\u4fee\u6b63</option><option value="approved">\u5df2\u8ba4\u53ef</option></select></div>
      <div class="row"><a href="/framework-architecture.html">\u67b6\u6784\u4e0e\u6279\u6b21\u53f0\u8d26 \u2197</a><button class="tight" data-action="hide">\u5b8c\u5168\u9690\u85cf</button></div>
      <div class="status" id="status" role="status">\u672c\u5730\u5c55\u793a \xb7 \u975e\u5de5\u7a0b\u9a8c\u6536</div>
      <small>Esc \u6536\u8d77 \xb7 Alt + Shift + D \u6062\u590d / \u5c55\u5f00</small>
    </footer>
  </section>
  <div class="dock"><button class="toggle" id="toggle" data-action="toggle" aria-label="\u6253\u5f00Framework\u5f00\u53d1\u5bfc\u822a" aria-expanded="false" aria-controls="panel" title="\u5f00\u53d1\u5bfc\u822a \xb7 Alt + Shift + D"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="2" width="4" height="4" rx="1"/><rect x="10" y="2" width="4" height="4" rx="1"/><rect x="2" y="10" width="4" height="4" rx="1"/><rect x="10" y="10" width="4" height="4" rx="1"/></svg></button></div>`;
  document.body.appendChild(host);
  const $ = id => root.getElementById(id);
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };
  const canonical = value => { const url = new URL(value, location.origin); if (/^\/(operations\/)?frame\/gate$/.test(url.pathname) && !url.searchParams.has('state')) url.searchParams.set('state','signin'); url.searchParams.sort(); return url.pathname + url.search; };
  const reviewKey = scene => 'framework-review:v2:' + canonical(scene?.href || location.href);
  const labels = { standalone:'\u72ec\u7acb\u9875\u9762', entry:'\u516c\u5171\u5165\u53e3', gates:'\u95e8\u7981\u72b6\u6001', pages:'\u5e94\u7528\u5916\u58f3', layouts:'\u5e03\u5c40\u6837\u4f8b', auxiliary:'\u5e2e\u52a9\u4e0eAI', flow:'\u5165\u53e3\u6d41\u7a0b', legacy:'\u5386\u53f2\u6837\u4f8b', tools:'\u516c\u5171\u53c2\u8003' };
  const feedbackLabels = { unreviewed:'\u672a\u67e5\u770b', changes:'\u5f85\u4fee\u6b63', approved:'\u5df2\u8ba4\u53ef' };
  let catalog = null, visible = [], navigation = [], currentScene = null, loading = false;
  $('plane').value = location.pathname.startsWith('/operations/') ? 'workforce' : (location.pathname.startsWith('/frame/') ? 'customer' : read('framework-navigator:plane') || 'customer');
  host.hidden = read('framework-navigator:hidden') === '1';
  const savedCategory = read('framework-navigator:category');
  $('category').value = savedCategory === 'standalone' ? 'pages' : savedCategory || 'all';
  if (!$('category').value) $('category').value = 'all';
  $('search').value = read('framework-navigator:query') || '';
  function open(value, restoreFocus = false, focusSearch = true) {
    write('framework-navigator:open', value ? '1' : '0');
    $('panel').hidden = !value;
    $('toggle').setAttribute('aria-expanded', String(value));
    if (value) { if (!catalog) loadCatalog(); refresh(); if (focusSearch) $('search').focus(); }
    else if (restoreFocus) $('toggle').focus();
  }
  function current() {
    const path = canonical(location.href);
    const exact = catalog?.scenes.find(scene => canonical(scene.href) === path);
    if (exact) return exact;
    return catalog?.scenes.find(scene => scene.routePrefixes?.some(prefix => location.pathname === prefix || location.pathname.startsWith(prefix + '/'))) || null;
  }
  function sceneLink(scene) {
    const a = document.createElement('a'); a.className = 'scene'; a.href = scene.href; a.title = scene.href;
    if (scene.id === currentScene?.id) a.setAttribute('aria-current', 'page');
    const text = document.createElement('span'); text.textContent = scene.label;
    const status = document.createElement('small'); status.textContent = scene.status; text.appendChild(status);
    const mark = document.createElement('span'); mark.className = 'mark'; mark.textContent = feedbackLabels[read(reviewKey(scene)) || 'unreviewed'] || feedbackLabels.unreviewed;
    a.append(text, mark); return a;
  }
  function refresh() {
    if (!catalog) return;
    currentScene = current();
    for (const option of $('category').options) if (option.value !== 'all') option.hidden = !catalog.scenes.some(scene => scene.category === option.value);
    const category = $('category').value, query = $('search').value.trim().toLowerCase();
    const pinned = catalog.scenes.filter(scene => scene.pinned);
    $('pinned').replaceChildren(...pinned.map(sceneLink));
    visible = catalog.scenes.filter(scene => !scene.pinned && (scene.plane === $('plane').value || scene.plane === 'shared') &&
      (category === 'all' || scene.category === category) && (!query || [scene.label,scene.href,scene.status].join(' ').toLowerCase().includes(query)));
    $('list').replaceChildren();
    const groups = ['entry','standalone','pages','layouts','auxiliary','gates','flow','tools','legacy'];
    visible.sort((a,b) => groups.indexOf(a.category) - groups.indexOf(b.category));
    const showLegacy = category === 'legacy' || !!query || currentScene?.category === 'legacy';
    navigation = [...pinned, ...visible.filter(scene => scene.category !== 'legacy' || showLegacy)];
    for (const group of groups) {
      const rows = visible.filter(scene => scene.category === group);
      if (!rows.length) continue;
      const section = document.createElement(group === 'legacy' ? 'details' : 'section');
      section.className = 'group';
      if (group === 'legacy') section.open = showLegacy;
      const heading = document.createElement(group === 'legacy' ? 'summary' : 'div');
      heading.className = 'group-title'; heading.textContent = labels[group] + ' \xb7 ' + rows.length;
      section.appendChild(heading);
      for (const scene of rows) {
        section.appendChild(sceneLink(scene));
      }
      $('list').appendChild(section);
    }
    if (!visible.length && !pinned.some(scene => scene.category === category)) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = '\u6ca1\u6709\u5339\u914d\u9875\u9762'; $('list').appendChild(empty); }
    const active = navigation.findIndex(scene => scene.id === currentScene?.id);
    $('previous').disabled = active <= 0;
    $('next').disabled = !navigation.length || active >= navigation.length - 1;
    $('feedback').value = read(reviewKey(null)) || 'unreviewed';
    $('current').textContent = currentScene ? currentScene.label + ' \xb7 ' + location.pathname : location.pathname;
    $('current').title = location.pathname + location.search;
    $('summary').textContent = catalog.summary.pageEntries + '\u4e2a\u72ec\u7acb\u5165\u53e3 \xb7 ' + catalog.summary.gateStates + '\u79cd\u95e8\u7981\u72b6\u6001 \xb7 \u5f53\u524d\u76ee\u5f55' + (visible.length + pinned.length) + '\u9879';
  }
  root.addEventListener('click', event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'toggle') open($('panel').hidden);
    if (action === 'close') open(false, true);
    if (action === 'hide') { open(false); host.hidden = true; write('framework-navigator:hidden', '1'); }
    if (action === 'previous' || action === 'next') {
      const active = navigation.findIndex(scene => scene.id === currentScene?.id);
      const next = navigation[active + (action === 'next' ? 1 : -1)];
      if (next) location.assign(next.href);
    }
  });
  $('search').addEventListener('input', () => { write('framework-navigator:query', $('search').value); refresh(); });
  $('plane').addEventListener('change', () => { write('framework-navigator:plane', $('plane').value); refresh(); });
  $('category').addEventListener('change', () => { write('framework-navigator:category', $('category').value); refresh(); });
  $('feedback').addEventListener('change', () => {
    const saved = write(reviewKey(null), $('feedback').value); refresh();
    $('status').textContent = saved ? '\u53cd\u9988\u5df2\u4fdd\u5b58\u5728\u672c\u673a \xb7 \u975e\u5de5\u7a0b\u9a8c\u6536' : '\u672c\u673a\u5b58\u50a8\u4e0d\u53ef\u7528\uff0c\u53cd\u9988\u672a\u4fdd\u5b58';
  });
  document.addEventListener('keydown', event => {
    if (event.altKey && event.shiftKey && event.code === 'KeyD') {
      event.preventDefault(); const wasHidden = host.hidden; host.hidden = false; write('framework-navigator:hidden', '0'); open(wasHidden || $('panel').hidden);
    } else if (event.key === 'Escape' && !$('panel').hidden) { open(false, true); }
  });
  addEventListener('popstate', refresh);
  addEventListener('hashchange', refresh);
  addEventListener('storage', refresh);
  // Next client navigation can update history without popstate.
  let previousLocation = location.pathname + location.search;
  const observer = new MutationObserver(() => {
    const nextLocation = location.pathname + location.search;
    if (nextLocation !== previousLocation) { previousLocation = nextLocation; refresh(); }
  });
  observer.observe(document.body, { childList:true, subtree:true });
  function loadCatalog() {
    if (loading) return;
    loading = true;
    fetch('/__dev/catalog.json', { cache:'no-store' }).then(response => {
      if (!response.ok) throw new Error('Catalog unavailable'); return response.json();
    }).then(value => { catalog = value; refresh(); }).catch(() => {
      $('summary').textContent = '\u9875\u9762\u76ee\u5f55\u6682\u4e0d\u53ef\u7528';
      $('status').textContent = '\u8bf7\u7a0d\u540e\u91cd\u65b0\u6253\u5f00\u5bfc\u822a';
    }).finally(() => { loading = false; });
  }
  if (!host.hidden && read('framework-navigator:open') === '1') open(true, false, false);
  loadCatalog();
})();
