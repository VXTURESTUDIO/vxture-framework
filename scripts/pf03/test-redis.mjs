import assert from 'node:assert/strict';
import { waitForRedis } from './wait-for-redis.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID, createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRedisCommercialCache } from '../../packages/framework-server/dist/index.js';

const execute = promisify(execFile);
const image = 'redis@sha256:858f009f9709ce576febc734aa78b8f6d624b82571f9ddb6bda4377c833b3499';
const name = 'pf03-redis-' + randomUUID();
async function docker(...args) {
  return (await execute('docker', args, { encoding: 'utf8', windowsHide: true, timeout: 60000, maxBuffer: 1024 * 1024 })).stdout.trim();
}
let started = false;
try {
  await docker('run', '--detach', '--name', name, '--network', 'none', '--read-only', '--cap-drop', 'ALL', '--user', '999:999',
    '--entrypoint', 'redis-server', image, '--save', '', '--appendonly', 'no'); started = true;
  const command = async (...args) => JSON.parse(await docker('exec', name, 'redis-cli', '--json', ...args));
  await waitForRedis(command);
  const cache = createRedisCommercialCache({ eval: (script, keys, args) => command('EVAL', script, String(keys.length), ...keys, ...args) });
  const key = 'fixture:c2';
  assert.equal(await cache.readOrReserve(key, 'loading:a', 45), 'loading:a');
  assert.equal(await cache.readOrReserve(key, 'loading:b', 45), 'loading:a');
  await cache.invalidate(key);
  assert.equal(await cache.readOrReserve(key, 'loading:b', 45), 'loading:b');
  assert.equal(await cache.writeIfCurrent(key, 'loading:a', '{"tier":"old"}'), false);
  assert.equal(await cache.writeIfCurrent(key, 'loading:b', '{"tier":null}'), true);
  assert.equal(await command('GET', key), '{"tier":null}');
  const ttl = await command('TTL', key); assert.ok(ttl > 0 && ttl <= 45);
  await cache.invalidate(key);
  assert.equal(await cache.writeIfCurrent(key, 'loading:b', '{"tier":"resurrected"}'), false);
  assert.equal(await command('GET', key), null);
  assert.equal(await cache.readOrReserve('fixture:other-runtime', 'loading:other', 45), 'loading:other');
  assert.equal(await command('GET', key), null);
  const version = (await docker('exec', name, 'redis-server', '--version')).match(/v=([^ ]+)/)?.[1];
  assert.ok(version);
  const source = await readFile(new URL('../../packages/framework-server/src/commercial-cache.ts', import.meta.url), 'utf8');
  const out = new URL('../../output/pf03/redis.json', import.meta.url);
  await mkdir(new URL('.', out), { recursive: true });
  await writeFile(out, JSON.stringify({ schemaVersion: 1, checkedAt: new Date().toISOString(), image, version,
    sourceSha256: createHash('sha256').update(source.replaceAll('\r\n', '\n')).digest('hex'),
    passed: ['marker-reservation', 'invalidation-fence', 'preserved-ttl', 'no-resurrection', 'separate-key'],
    scope: 'Actual isolated Redis Lua cache only; not RP, session-store or live platform acceptance' }, null, 2) + '\n');
  console.log('PF03 actual Redis passed: reservation, invalidation fence, TTL, no resurrection and isolated keys.');
} finally {
  if (started) await docker('rm', '--force', name);
}
