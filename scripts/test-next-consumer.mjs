import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { getConsumer, output, run, write, digest } from './pf01/helpers.mjs';

const packed = await getConsumer();
const { consumer } = packed;
const reservation = createServer();
await new Promise((accept, reject) => { reservation.once('error', reject); reservation.listen(0, '127.0.0.1', accept); });
const port = reservation.address().port;
await new Promise(accept => reservation.close(accept));
const productOrigin = `http://127.0.0.1:${port}`;
const next = resolve(consumer, 'node_modules/next/dist/bin/next');
await write(consumer, 'next.config.mjs', `export default {experimental:{cpus:1},outputFileTracingRoot:process.cwd()};\n`);
await write(consumer, 'tsconfig.json', JSON.stringify({ compilerOptions: {
  target: 'ES2022', module: 'esnext', moduleResolution: 'bundler', jsx: 'preserve',
  strict: true, noEmit: true, esModuleInterop: true, skipLibCheck: false,
  plugins: [{ name: 'next' }],
}, include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'], exclude: ['node_modules'] }));
await write(consumer, 'app/layout.tsx', `import type {ReactNode} from 'react';
export default function Layout({children}:{children:ReactNode}){return <html lang="en"><body>{children}</body></html>}`);
await write(consumer, 'app/child.tsx', `"use client";
import {useFrameworkSnapshot} from '@vxturestudio/product-framework/react';
export default function Child(){return <p>{useFrameworkSnapshot().person?.displayName}</p>}`);
await write(consumer, 'app/page.tsx', `import {FrameworkProvider} from '@vxturestudio/product-framework/react';
import {parseSessionSnapshot} from '@vxturestudio/product-framework/contracts';
import {createFrameworkRuntime} from '@vxturestudio/product-framework-server';
import Child from './child';
export default function Page(){
const runtime=createFrameworkRuntime({productCode:'fixturea',issuer:'https://accounts.example',clientId:'a',plane:'workforce',environment:'stable',configGeneration:1});
const scopeKey=runtime.displayScope({plane:'workforce',subject:'PF01_SECRET_CANARY'});runtime.dispose();
const snapshot=parseSessionSnapshot({schemaVersion:1,plane:'workforce',status:'authenticated',scopeKey,person:{displayName:'Packed Next fixture'}});
return <FrameworkProvider snapshot={snapshot}><Child/></FrameworkProvider>;
}`);
await write(consumer, 'app/auth/[action]/route.ts', `import {createCustomerApp} from '@vxturestudio/product-framework-server';
export const runtime='nodejs'; export const dynamic='force-dynamic';
const app=createCustomerApp({productCode:'fixturea',issuer:'https://accounts.example',clientId:'fixture-a',plane:'customer',environment:'stable',configGeneration:1,
deploymentId:'next-fixture',appOrigin:${JSON.stringify(productOrigin)},redirectUri:${JSON.stringify(productOrigin + '/auth/callback')},postLogoutRedirectUri:${JSON.stringify(productOrigin + '/')},platformBaseUrl:'https://platform.example'},
{redis:{eval:async()=>{throw new Error('fixture-storage-offline')}},authorization:async()=>{throw new Error('fixture-credentials-unconfigured')}});
export const GET=(request:Request)=>app.handleMounted(request); export const POST=GET;
`);
await write(consumer, 'app/operations/auth/[action]/route.ts', `import {createWorkforceApp} from '@vxturestudio/product-framework-server';
export const runtime='nodejs'; export const dynamic='force-dynamic';
const app=createWorkforceApp({productCode:'fixturea',productId:'00000000-0000-0000-0000-000000000001',issuer:'https://accounts.example',clientId:'fixture-ops',plane:'workforce',environment:'stable',configGeneration:1,
deploymentId:'next-staff-fixture',appOrigin:${JSON.stringify(productOrigin)},redirectUri:${JSON.stringify(productOrigin + '/operations/auth/callback')},postLogoutRedirectUri:${JSON.stringify(productOrigin + '/operations')}},
{redis:{eval:async()=>{throw new Error('fixture-storage-offline')}},authorization:async()=>{throw new Error('fixture-credentials-unconfigured')},policy:{permits:async()=>false,audit:async()=>{}}});
export const GET=(request:Request)=>app.handleMounted(request); export const POST=GET;
`);
run(process.execPath, [next, 'build'], consumer);
const chunks = [];
async function scan(directory) {
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const file = resolve(directory, item.name);
    if (item.isDirectory()) await scan(file);
    else if (item.name.endsWith('.js')) {
      const code = await readFile(file, 'utf8');
      assert.ok(!/PF01_SECRET_CANARY|node:crypto|createFrameworkRuntime/.test(code), 'Server-only code or canary entered Next client chunks');
      const name = 'next-validated/' + relative(resolve(consumer, '.next/static/chunks'), file).replaceAll('\\', '/');
      await write(output, name, code);
      chunks.push({ file: name, sha256: digest(code) });
    }
  }
}
await scan(resolve(consumer, '.next/static/chunks'));
assert.ok(chunks.length > 0);
const server = spawn(process.execPath, [next, 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
  cwd: consumer, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
});
let logs = '';
for (const stream of [server.stdout, server.stderr]) stream.on('data', bytes => { logs = (logs + bytes.toString()).slice(-12000); });
let html;
try {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}`, { signal: AbortSignal.timeout(2000) });
      if (response.status === 200) { html = await response.text(); break; }
    } catch { /* The local server may still be starting. */ }
    if (server.exitCode !== null) break;
    await delay(250);
  }
  assert.ok(html, `Next consumer did not serve a successful page: ${logs}`);
  assert.ok(html.includes('Packed Next fixture'));
  assert.ok(!html.includes('PF01_SECRET_CANARY'));
  const anonymous = await fetch(productOrigin + '/auth/session');
  assert.equal(anonymous.status, 200); assert.equal((await anonymous.json()).status, 'anonymous');
  const unavailable = await fetch(productOrigin + '/auth/session', { headers: { cookie: 'vx_fixturea_session=' + 'a'.repeat(43) } });
  assert.equal(unavailable.status, 503);
  assert.doesNotMatch(await unavailable.text(), /fixture-storage-offline|credential|token/i);
  const staffAnonymous = await fetch(productOrigin + '/operations/auth/session');
  assert.equal(staffAnonymous.status, 200); const staffBody = await staffAnonymous.json();
  assert.equal(staffBody.plane, 'workforce'); assert.equal(staffBody.workspace, undefined);
} finally {
  if (server.exitCode === null) {
    server.kill();
    await Promise.race([new Promise(accept => server.once('exit', accept)), delay(5000)]);
  }
}
await write(consumer, 'app/forbidden/page.tsx', `"use client";
import {createFrameworkRuntime} from '@vxturestudio/product-framework-server';
export default function Forbidden(){return <button onClick={()=>createFrameworkRuntime({productCode:'fixturea',issuer:'https://accounts.example',clientId:'a',plane:'workforce',environment:'stable',configGeneration:1})}>Forbidden import</button>}`);
const rejected = run(process.execPath, [next, 'build'], consumer, 1);
const log = rejected.stdout + rejected.stderr;
assert.match(log, /product-framework-server/);
assert.match(log, /not exported|Module not found|Can't resolve/);
await writeFile(resolve(output, 'next-fixture.html'), html);
await writeFile(resolve(output, 'next.json'), JSON.stringify({ passed: true, next: '15.5.29',
  buildDigest: packed.buildDigest, inputDigest: packed.inputDigest,
  html: { file: 'next-fixture.html', sha256: digest(html) }, chunks, negativeControl: 'client-server-import-build-rejected',
  scope: 'Packed Next App Router RSC and SSR; no platform authentication or product UI acceptance' }, null, 2));
console.log('Packed Next App Router page built and served; client chunks clean; forbidden server import failed the real Next build.');
