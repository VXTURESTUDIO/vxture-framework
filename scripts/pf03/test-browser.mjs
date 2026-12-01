import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { getConsumer } from '../pf01/helpers.mjs';
import { resolvePackedServer } from './packed-entry.mjs';
import { createIntegrationFixture } from './integration-fixture.mjs';
const packed = process.argv.includes('--packed') ? await getConsumer() : null;
const entrypoint = packed ? resolvePackedServer(packed) : fileURLToPath(new URL('../../packages/framework-server/dist/index.js', import.meta.url));
const library = await import(pathToFileURL(entrypoint).href);
const resolveDir = packed?.pureConsumer ?? fileURLToPath(new URL('../../', import.meta.url));
const importPath = packed ? '@vxturestudio/product-framework/client' : './packages/framework/dist/client/index.js';
const code = await build({ stdin: { contents: `import {createCustomerSessionClient} from ${JSON.stringify(importPath)};
const client=createCustomerSessionClient();window.fixtureClient=client;client.subscribe(()=>{document.querySelector('#status').textContent=client.current()?.status??'unknown';});
document.querySelector('#refresh').onclick=async()=>{const state=await client.read();document.querySelector('#status').textContent=state.status;document.querySelector('#name').textContent=state.person?.displayName??'';};
document.querySelector('#save').onclick=()=>client.saveDraft('conversation',document.querySelector('#draft').value);
document.querySelector('#refresh').click();`, resolveDir }, bundle: true, platform: 'browser', format: 'esm', write: false, metafile: true });
assert.ok(Object.keys(code.metafile.inputs).every(path => !path.includes('framework-server') && !path.includes('jose')));
const page = '<!doctype html><meta charset="utf-8"><title>PF03 functional fixture</title><a href="/auth/login?returnTo=/" id="login">Sign in</a><button id="refresh">Refresh session</button><form action="/auth/logout" method="post"><button>Sign out</button></form><div id="status"></div><div id="name"></div><label>Draft<input id="draft"></label><button id="save">Save draft</button><script type="module" src="/client.js"></script>';
const fixture = await createIntegrationFixture(library, { page, browserCode: code.outputFiles[0].text });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
try {
  const first = await context.newPage();
  await first.goto(fixture.first.base); await first.locator('#status').filter({ hasText: 'anonymous' }).waitFor();
  await first.getByRole('link', { name: 'Sign in', exact: true }).click();
  await first.locator('#status').filter({ hasText: 'authenticated' }).waitFor();
  assert.equal(await first.locator('#name').textContent(), 'Fixture Member');
  const cookies = await context.cookies(fixture.first.base), sessionCookie = cookies.find(cookie => cookie.name === fixture.first.cookieName);
  assert.ok(sessionCookie?.httpOnly); assert.equal(sessionCookie.sameSite, 'Lax'); assert.match(sessionCookie.value, /^[A-Za-z0-9_-]{43}$/);
  assert.doesNotMatch(await first.evaluate(() => document.cookie), new RegExp(fixture.first.cookieName));
  assert.equal(await first.evaluate(() => localStorage.length + sessionStorage.length), 0);
  await first.getByLabel('Draft').fill('Browser fixture draft'); await first.getByRole('button', { name: 'Save draft', exact: true }).click();
  assert.equal(await first.evaluate(() => window.fixtureClient.readDraft('conversation')), 'Browser fixture draft');
  const access = await first.evaluate(() => window.fixtureClient.readAccess()); assert.equal(access.status, 'open');
  const second = await context.newPage(); await second.goto(fixture.first.base); await second.locator('#status').filter({ hasText: 'authenticated' }).waitFor();
  const appRequest = new Request(fixture.first.base + '/auth/session', { headers: { cookie: sessionCookie.name + '=' + sessionCookie.value } });
  const serverContext = await fixture.first.app.serverContext(appRequest);
  const token = await fixture.sign({ sid: serverContext.session.sid, jti: 'browser-revoke', events: { 'http://schemas.openid.net/event/backchannel-logout': {} } }, fixture.first.config.clientId);
  const revoke = await fetch(fixture.first.base + '/auth/backchannel-logout', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ logout_token: token }) }); assert.equal(revoke.status, 204);
  await Promise.all([first, second].map(tab => tab.locator('#status').filter({ hasText: 'anonymous' }).waitFor()));
  await first.getByRole('link', { name: 'Sign in', exact: true }).click(); await first.locator('#status').filter({ hasText: 'authenticated' }).waitFor();
  assert.equal(await first.evaluate(() => window.fixtureClient.readDraft('conversation')), '');
  const otherProduct = await context.newPage(); await otherProduct.goto(fixture.second.base);
  await otherProduct.locator('#status').filter({ hasText: 'anonymous' }).waitFor();
  await otherProduct.getByRole('link', { name: 'Sign in', exact: true }).click(); await otherProduct.locator('#status').filter({ hasText: 'authenticated' }).waitFor();
  await otherProduct.getByRole('button', { name: 'Sign out', exact: true }).click();
  await otherProduct.locator('#status').filter({ hasText: 'anonymous' }).waitFor();
  assert.equal(await first.locator('#status').textContent(), 'authenticated');
  const hostile = await first.evaluate(async () => (await fetch('/auth/events?scope=other')).status); assert.equal(hostile, 403);
  await mkdir(new URL('../../output/pf03/', import.meta.url), { recursive: true });
  await first.screenshot({ path: fileURLToPath(new URL('../../output/pf03/browser.png', import.meta.url)) });
  await writeFile(new URL('../../output/pf03/browser.json', import.meta.url), JSON.stringify({ schemaVersion: 1, checkedAt: new Date().toISOString(), packed: Boolean(packed),
    ...(packed ? { inputDigest: packed.inputDigest, buildDigest: packed.buildDigest } : {}), browser: browser.version(),
    scope: 'Functional browser fixture, signed mock IdP and real Redis; not vxtpl visual parity or live platform acceptance',
    passed: ['top-level-pkce-login', 'http-only-cookie-no-token-storage', 'session-display', 'same-origin-access', 'scope-draft', 'two-tab-revocation-sse', 'new-login-cleared-draft', 'second-product-isolation', 'top-level-post-logout-product-isolation', 'event-query-denial'] }, null, 2) + '\n');
  console.log('PF03 actual Chromium passed: top-level login, opaque cookie, access, drafts, two-tab revocation and product isolation.');
} finally { await context.close(); await browser.close(); await fixture.close(); }
