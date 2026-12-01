import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
let raw = ''; for await (const chunk of process.stdin) raw += chunk;
const { config, container, cookie, entrypoint } = JSON.parse(raw);
const library = await import(pathToFileURL(entrypoint).href);
const execute = promisify(execFile);
const app = library.createCustomerApp(config, {
  authorization: async () => library.basicClientAuthorization(config.clientId, 'fixture:credential:a'),
  redis: { async eval(script, keys, args) {
    const result = await execute('docker', ['exec', container, 'redis-cli', '--json', 'EVAL', script, String(keys.length), ...keys, ...args], { encoding: 'utf8', windowsHide: true, timeout: 15000 });
    return JSON.parse(result.stdout);
  } },
});
try {
  const context = await app.serverContext(new Request(config.appOrigin + '/auth/session', { headers: { cookie } }));
  process.stdout.write(JSON.stringify({ authenticated: Boolean(context), fingerprint: context ? createHash('sha256').update(context.session.accessToken).digest('hex') : null }));
} finally { app.dispose(); }
