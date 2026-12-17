import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { assertSourceFreshness, ledgerPath } from './check-contract-ledger.mjs';
import { assertContextReference } from './context-reference.mjs';

// Read-only diagnostics. No credentials are printed or sent to local probes.
const execute = promisify(execFile);
const roots = { vxtpl: resolve(process.argv[2] ?? ''), karda: resolve(process.argv[3] ?? '') };
assert.ok(process.argv.length === 4 || process.argv.length === 5, 'Use node scripts/verify-pf00.mjs <vxtpl-root> <karda-root> [platform-root]');
const ledger = JSON.parse(await readFile(ledgerPath, 'utf8'));
const report = { schemaVersion: 1, observedAt: new Date().toISOString(),
  acceptance: 'not-accepted', checks: [] };
const add = (id, status, observation) => report.checks.push({ id, status, observation });

async function command(file, args, options = {}) {
  try {
    const result = await execute(file, args, { timeout: 60000, maxBuffer: 2 * 1024 * 1024, ...options });
    return { code: 0, stdout: result.stdout, stderr: result.stderr };
  } catch (error) {
    return { code: typeof error.code === 'number' ? error.code : -1,
      stdout: String(error.stdout ?? ''), stderr: String(error.stderr ?? '') };
  }
}

const structure = await command(process.execPath, ['scripts/check-repository.mjs']);
add('repository-contracts', structure.code === 0 ? 'passed' : 'failed', { exitCode: structure.code });
const packageBuild = await command(process.execPath, ['node_modules/typescript/bin/tsc', '-b']);
add('package-build', packageBuild.code === 0 ? 'passed' : 'failed', { exitCode: packageBuild.code });
const tests = await command(process.execPath, ['--test', 'tests/*.test.mjs']);
const count = label => Number(tests.stdout.match(new RegExp(`(?:# |\\u2139 )${label} (\\d+)`))?.[1] ?? -1);
add('framework-tests', tests.code === 0 ? 'passed' : 'failed', {
  exitCode: tests.code, tests: count('tests'), passed: count('pass'), failed: count('fail'), skipped: count('skipped'),
  outputSha256: createHash('sha256').update(tests.stdout).digest('hex'),
});
try {
  await assertSourceFreshness(ledger, roots);
  add('source-freshness', 'passed', { snapshotCount: Object.keys(ledger.sourceSnapshots).length });
} catch (error) { add('source-freshness', 'failed', { reason: error.message }); }
const prepare = await command(process.execPath, ['scripts/release/prepare.mjs']);
add('planned-release-refusal', prepare.code !== 0 && prepare.stderr.includes('not approved for release') ? 'passed' : 'failed',
  { exitCode: prepare.code, expected: 'planned implementation refuses release' });
const missingExpiryProbe = await command(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', `
  import {generateKeyPair,SignJWT} from 'jose';
  import {verifyToken} from './app/auth/lib/oidc.ts';
  const {privateKey,publicKey}=await generateKeyPair('RS256');
  const token=await new SignJWT({sub:'usr_fixture'}).setProtectedHeader({alg:'RS256'})
    .setIssuer('https://issuer.example').setAudience('fixture-client').sign(privateKey);
  try {await verifyToken(token,{issuer:'https://issuer.example',clientId:'fixture-client'},
    {keyResolver:publicKey});console.log('accepted-without-exp');}
  catch {console.log('rejected-without-exp');}
`], { cwd: resolve(roots.vxtpl, 'portals/app') });
add('customer-jwt-missing-exp', missingExpiryProbe.code !== 0 ? 'unavailable'
  : missingExpiryProbe.stdout.trim() === 'rejected-without-exp' ? 'passed' : 'failed', {
  exitCode: missingExpiryProbe.code, expected: 'reject missing exp under the documented required-exp verifier contract',
  observed: missingExpiryProbe.code === 0 ? missingExpiryProbe.stdout.trim() : 'probe could not run',
  credentials: 'locally generated key only; no platform token or network',
});

async function probe(id, url, select) {
  try {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
    const data = await response.json().catch(() => null);
    add(id, 'observed', { httpStatus: response.status, ...select(data) });
  } catch (error) { add(id, 'unavailable', { error: error.cause?.code ?? error.name }); }
}
await Promise.all([
  probe('local-session', 'http://127.0.0.1:4000/auth/session', data => ({ authenticated: data?.authenticated ?? null })),
  probe('local-access', 'http://127.0.0.1:4000/api/access', data => ({ status: data?.status ?? null, reason: data?.reason ?? null })),
  probe('production-session', 'https://vxtpl.vxture.com/auth/session', data => ({ authenticated: data?.authenticated ?? null })),
  probe('oidc-discovery', 'https://accounts.vxture.com/.well-known/openid-configuration', data => ({
    issuer: data?.issuer ?? null, tokenEndpoint: data?.token_endpoint ?? null, jwksUri: data?.jwks_uri ?? null,
  })),
]);
for (const [id, path, options, expected] of [
  ['callback-without-state', '/auth/callback', { method: 'GET' }, [303]],
  ['cross-origin-logout', '/auth/logout', { method: 'POST', headers: { origin: 'https://invalid.example' } }, [403]],
  ['unsigned-standard-webhook', '/api/webhooks/vxture', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }, [401]],
  ['unsigned-legacy-webhook', '/provisioning/webhook', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }, [401]],
  ['invalid-backchannel', '/auth/backchannel-logout', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'logout_token=invalid' }, [400, 503]],
]) {
  try {
    const response = await fetch('http://127.0.0.1:4000' + path, {
      ...options, redirect: 'manual', signal: AbortSignal.timeout(20000),
    });
    add(id, expected.includes(response.status) ? 'passed' : 'failed', {
      httpStatus: response.status, expected, scope: 'rejected invalid input only; no authenticated success asserted',
    });
    await response.body?.cancel();
  } catch (error) { add(id, 'unavailable', { error: error.cause?.code ?? error.name }); }
}

const repo = 'repos/VXTURESTUDIO/vxture-framework';
for (const [id, path, select] of [
  ['release-environment', '/environments/package-release', value => ({
    protectionRuleCount: value.protection_rules?.length ?? null, adminBypass: value.can_admins_bypass,
  })],
  ['main-protection', '/branches/main/protection', value => ({
    enforcedForAdmins: value.enforce_admins?.enabled ?? false,
    requiredApprovals: value.required_pull_request_reviews?.required_approving_review_count ?? 0,
  })],
  ['framework-pr-review', '/pulls/1/reviews', value => ({
    reviewCount: value.length, humanApprovalCount: value.filter(item => item.state === 'APPROVED' && item.user?.type === 'User').length,
  })],
  ['release-workflow-on-main', '/contents/.github/workflows/release.yml?ref=main', value => ({ path: value.path })],
]) {
  const result = await command('gh', ['api', repo + path]);
  let value;
  try { value = JSON.parse(result.stdout); } catch { value = null; }
  if (result.code === 0 && value) {
    const observation = select(value);
    const missingProtection = id === 'release-environment' && (observation.protectionRuleCount === 0 || observation.adminBypass !== false);
    const missingReview = id === 'framework-pr-review' && observation.humanApprovalCount === 0;
    add(id, missingProtection || missingReview ? 'failed' : 'observed', observation);
  }
  else add(id, 'unavailable', { exitCode: result.code, httpStatus: value?.status ?? null });
}
const executionFile = resolve(roots.karda, 'portals/app/app/operations/lib/execution-client.ts');
const executionSource = await readFile(executionFile, 'utf8');
const contextPin = JSON.parse(await readFile('docs/30-design/22-platform-contract-pin.json', 'utf8'));
if (process.argv[4]) {
  try {
    const server = await readFile(resolve(process.argv[4], contextPin.platform.path), 'utf8');
    assertContextReference(contextPin, server, executionSource);
    add('platform-context-reference', 'passed', { path: contextPin.path, sourceCommit: contextPin.platform.commit,
      reason: 'Current M2 source and client agree; historical P1 cost-context is not the current implementation. No deployment assertion.' });
  } catch (error) { add('platform-context-reference', 'failed', { reason: error.message }); }
} else add('platform-context-reference', 'unavailable', { reason: 'Provide the platform checkout to verify the pinned source bytes' });
add('platform-deployed-schema', 'unavailable', { reason: 'Source agreement is not an authenticated response from a pinned deployed version' });
for (const [name, root, required] of [
  ['customer', roots.vxtpl, ['OIDC_RP_ENABLED', 'OIDC_CLIENT_SECRET', 'OIDC_REDIRECT_URI', 'PLATFORM_API_URL']],
  ['workforce', roots.karda, ['KARDA_OPS_ENABLED', 'KARDA_OPS_CLIENT_ID', 'KARDA_OPS_CLIENT_SECRET', 'KARDA_OPS_PRODUCT_ID', 'PLATFORM_API_URL']],
]) {
  const values = Object.fromEntries(required.map(key => [key, process.env[key] ?? '']));
  for (const file of ['.env', '.env.local', 'portals/app/.env', 'portals/app/.env.local']) {
    const body = await readFile(resolve(root, file), 'utf8').catch(() => '');
    for (const line of body.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
      if (match && required.includes(match[1]) && !values[match[1]]) values[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  }
  const missing = required.filter(key => key.endsWith('ENABLED') ? values[key] !== 'on' : !values[key]);
  add(`${name}-authenticated-integration`, 'unavailable', {
    missingLocalConfigKeys: missing,
    reason: missing.length ? 'Inspected process and conventional local config lack required settings. Secrets are not logged; registration and authorized session cannot be inferred.'
      : 'Config presence is not validated registration or an authorized test session; positive integration needs explicit live evidence.',
  });
}
add('package-runtime-and-ui', 'not-in-phase', {
  reason: 'PF01 boundary exports are local-only; this PF00 diagnostic does not replace packed/Next/browser tests or future UI/Figma acceptance.',
});
report.checks.sort((a, b) => a.id.localeCompare(b.id));
const engineeringIds = ['repository-contracts', 'framework-tests', 'source-freshness',
  'package-build',
  'planned-release-refusal', 'customer-jwt-missing-exp', 'platform-context-reference',
  'callback-without-state', 'cross-origin-logout', 'unsigned-standard-webhook',
  'unsigned-legacy-webhook', 'invalid-backchannel'];
report.engineeringChecksPassed = engineeringIds.every(id => report.checks.some(check => check.id === id && check.status === 'passed'));
report.externalAcceptanceBlockers = report.checks.filter(check =>
  !engineeringIds.includes(check.id) && ['failed', 'unavailable'].includes(check.status)).map(check => check.id);
await mkdir('output/pf00', { recursive: true });
await writeFile('output/pf00/verification.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
// A completed diagnostic run must never masquerade as accepted PF00.
process.exitCode = report.checks.some(check => ['failed', 'unavailable'].includes(check.status)) ? 1 : 0;
