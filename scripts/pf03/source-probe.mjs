// Runs only against explicitly supplied reference sources. No network or real credentials.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const app = process.argv[2];
assert.ok(app, 'Pass the product app directory');
const moduleAt = async path => {
  const loaded = await import(pathToFileURL(resolve(app, path)).href);
  return { ...loaded.default, ...loaded };
};
const results = [];
const record = (id, boundaryPassed, observation, classification) => results.push({ id, boundaryPassed, observation, classification,
  blocksPF03: id !== 'resource-unknown-values' && !boundaryPassed });

const { freshSession } = await moduleAt('app/auth/lib/session.ts');
let release;
const held = new Promise(yes => { release = yes; });
const calls = { a: 0, b: 0 };
function runtimeDependencies(name) {
  let stored = { sub: `fixture-${name}`, accessToken: `fixture-${name}-old`, idToken: 'fixture-id',
    refreshToken: `fixture-${name}-refresh`, accessExpiresAt: 0 };
  return {
    getSession: async () => stored,
    acquireRefresh: async () => true, releaseRefresh: async () => {}, deleteSession: async () => {},
    refreshTokens: async () => { calls[name]++; await held; return { access_token: `fixture-${name}-new`, refresh_token: `fixture-${name}-next`, token_type: 'Bearer', expires_in: 300 }; },
    rotateSession: async (_cid, _sid, _previous, next) => { stored = next; return true; },
  };
}
const a = freshSession({ clientId: 'same-client', issuer: 'https://a.example' }, 'same-session', runtimeDependencies('a'));
const b = freshSession({ clientId: 'same-client', issuer: 'https://b.example' }, 'same-session', runtimeDependencies('b'));
release();
const [first, second] = await Promise.all([a, b]);
record('refresh-runtime-namespace', first.sub !== second.sub && calls.b === 1,
  { refreshCallsA: calls.a, refreshCallsB: calls.b, secondReceivedFirstRuntime: second.sub === first.sub },
  'Generalization boundary: the single-product module cannot be copied into a multi-runtime library unchanged. Not evidence of a deployed cross-product exploit.');

const s2s = await moduleAt('app/lib/s2s-token.ts');
const savedFetch = globalThis.fetch;
const keys = ['OIDC_ISSUER', 'OIDC_CLIENT_ID', 'OIDC_CLIENT_SECRET'];
const savedEnv = Object.fromEntries(keys.map(key => [key, process.env[key]]));
try {
  let exchangeCalls = 0;
  globalThis.fetch = async () => {
    exchangeCalls++;
    const claims = Buffer.from(JSON.stringify({ aud: 'vxture', act: { sub: process.env.OIDC_CLIENT_ID }, mode: 'obo', exp: Math.floor(Date.now()/1000)+300 })).toString('base64url');
    return Response.json({ access_token: `fixture.${claims}.signature`, expires_in: 300 });
  };
  Object.assign(process.env, { OIDC_ISSUER: 'http://127.0.0.1:1', OIDC_CLIENT_ID: 'fixture-a', OIDC_CLIENT_SECRET: 'fixture-only-a' });
  s2s.resetS2STokenCache();
  const tokenA = await s2s.mintS2S('vxture', { subjectToken: 'same-fixture-subject' });
  Object.assign(process.env, { OIDC_ISSUER: 'http://127.0.0.1:2', OIDC_CLIENT_ID: 'fixture-b', OIDC_CLIENT_SECRET: 'fixture-only-b' });
  const tokenB = await s2s.mintS2S('vxture', { subjectToken: 'same-fixture-subject' });
  record('s2s-runtime-namespace', exchangeCalls === 2 && tokenA.claims.act.sub !== tokenB.claims.act.sub,
    { exchangeCalls, secondReceivedFirstClientTicket: tokenB.claims.act.sub === 'fixture-a' },
    'Generalization boundary: process-global token cache lacks issuer/client/config-generation partition. No real ticket was used.');
  s2s.resetS2STokenCache();
  globalThis.fetch = async () => new Response(JSON.stringify({ message: 'invalid_client', detail: 'PF03_PRIVATE_CANARY' }), { status: 400 });
  let rawReflected = false;
  try { await s2s.mintS2S('vxture', { subjectToken: 'fixture' }); } catch(error) { rawReflected = error.message.includes('PF03_PRIVATE_CANARY'); }
  record('s2s-error-redaction', !rawReflected, { upstreamBodyEnteredErrorMessage: rawReflected },
    'Library error contract gap: retain status/code internally but do not expose arbitrary upstream body through errors or logs.');
} finally {
  globalThis.fetch = savedFetch;
  s2s.resetS2STokenCache();
  for (const [key,value] of Object.entries(savedEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
}

const { readCachedEntitlement, invalidateWorkspaceEntitlement } = await moduleAt('app/entitlement/platform-resolver.ts');
const { EMPTY_ENTITLEMENT, hasProductAccess, hasDataAccess } = await moduleAt('app/entitlement/types.ts');
const entitlement = { ...EMPTY_ENTITLEMENT, workspace_id: 'fixture-workspace', product: 'vxtpl', tier: 'pro' };
const corrupt = await readCachedEntitlement('fixture-workspace', async () => { throw Error('A malformed cached envelope must trigger a live load'); }, {
  eval: async () => JSON.stringify({ workspace_id: 'fixture-workspace', product: 'vxtpl', tier: 'pro' }),
});
record('c2-cache-schema', Array.isArray(corrupt.quota_pools) && typeof corrupt.bundled === 'boolean',
  { malformedSameScopeCacheReturned: !Array.isArray(corrupt.quota_pools) },
  'Extraction hardening: the cache currently validates only workspace/product, not the complete required C2 envelope. Cache is server controlled, not public input.');

let current = null, loads = 0;
const redis = {
  eval: async (script, _n, _key, marker, value) => {
    if (script.includes('KEEPTTL')) { if(current !== marker) return 0; current = value; return 1; }
    if(current === null) current = marker;
    return current;
  },
  del: async () => { current = null; return 1; },
};
const fenced = await readCachedEntitlement('fixture-workspace', async () => {
  loads++;
  if(loads === 1) { await invalidateWorkspaceEntitlement('fixture-workspace',redis); return { ...entitlement, tier: 'pro' }; }
  return { ...entitlement, tier: null };
}, redis);
record('c2-invalidation-fence', loads === 2 && fenced.tier === null, { loads, staleReplyDiscarded: fenced.tier === null },
  'Positive simulated storage result only; real Redis Lua atomicity requires separate integration execution.');
const bundled = { ...entitlement, tier: null, bundled: true };
record('subscription-seat-separation', !hasProductAccess(bundled) && hasDataAccess(bundled),
  { bundledWithoutTierAllowsUI: hasProductAccess(bundled), bundledWithoutTierAllowsData: hasDataAccess(bundled) },
  'Commercial axes stay separate. Product-assignment checks remain an additional server-side condition.');

const { parseEntitlementEnvelope } = await moduleAt('app/entitlement/platform-client.ts');
const quota = parseEntitlementEnvelope('fixture-workspace','vxtpl',{ quota_pools: [{ metric: 'fixture.metric' }] });
record('resource-unknown-values', quota.quota_pools[0]?.remaining === null,
  { missingQuotaNumericFieldsBecomeZero: quota.quota_pools[0]?.remaining === 0 },
  'Compatibility finding: legacy commercial parser defaults missing numeric pool values to zero; PF06 ResourceSnapshot requires explicit unknown. Decide at adapter boundary, not by silently changing commercial gates.');

console.log(JSON.stringify({ schemaVersion: 1, scope: 'Reference-source offline probes, no platform authentication or framework implementation acceptance', results }));
