import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { transform } from 'esbuild';

test('development entry matches the browser Host, isolates sample cookies and is absent in production', async () => {
  const source = await readFile(new URL('../tools/dev-showcase/src/entry-server.ts', import.meta.url), 'utf8');
  const server = new URL('../packages/framework-server/dist/index.js', import.meta.url).href;
  const { code } = await transform(source.replace('"@vxturestudio/app-framework-server"', JSON.stringify(server)), { loader: 'ts', format: 'esm', target: 'node24' });
  const { showcaseEntry } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
  const previous = process.env.NODE_ENV;
  const call = (plane, { method = 'GET', host = '127.0.0.1:4117', origin = 'http://127.0.0.1:4117', cookie = '', site = 'same-origin', action = 'sign-in' } = {}) => showcaseEntry(new Request('http://localhost:4117/api/' + (plane === 'workforce' ? 'operations/' : '') + 'dev/entry', { method, headers: { host, origin, cookie, 'sec-fetch-site': site, 'content-type': 'application/json' }, ...(method === 'POST' ? { body: JSON.stringify({ action }) } : {}) }), plane);
  const decision = async (plane, cookie) => (await (await call(plane, { cookie })).json()).decision;
  try {
    process.env.NODE_ENV = 'development';
    const signed = await call('customer', { method: 'POST' });
    assert.equal(signed.status, 200);
    const cookie = signed.headers.get('set-cookie').split(';')[0];
    assert.match(signed.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    assert.equal((await decision('customer', cookie)).state, 'allowed');
    const reloaded = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64') + '#development-module-reload');
    const afterReload = await reloaded.showcaseEntry(new Request('http://localhost:4117/api/dev/entry', { headers: { host: '127.0.0.1:4117', cookie } }), 'customer');
    assert.equal((await afterReload.json()).decision.state, 'allowed');
    assert.equal((await decision('workforce', cookie)).state, 'login');
    const renamed = cookie.replace('vxf_showcase_customer=', 'vxf_showcase_workforce=');
    assert.equal((await decision('workforce', renamed)).state, 'login');
    await call('workforce', { method: 'POST', cookie: renamed, action: 'sign-out' });
    assert.equal((await decision('customer', cookie)).state, 'allowed');
    for (const input of [{ origin: 'https://foreign.example' }, { origin: 'http://localhost:4117' }, { origin: '' }, { site: 'cross-site' }]) assert.equal((await call('customer', { method: 'POST', ...input })).status, 403);
    assert.equal((await call('customer', { method: 'POST', host: 'foreign.example' })).status, 404);
    assert.equal((await call('customer', { method: 'POST', host: 'localhost:4117', origin: 'http://localhost:4117' })).status, 200);
    await call('customer', { method: 'POST', cookie, action: 'sign-out' });
    assert.equal((await decision('customer', cookie)).state, 'login');
    process.env.NODE_ENV = 'production';
    assert.equal((await call('customer')).status, 404);
    assert.equal((await call('workforce', { method: 'POST' })).status, 404);
  } finally { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; }
});
