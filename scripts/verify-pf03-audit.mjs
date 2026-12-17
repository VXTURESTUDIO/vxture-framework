import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { assertPF03Audit } from './pf03/audit-contract.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const product = resolve(process.argv[2] ?? 'D:/MyWebSite/vxtureagents/vx-agent-vxtpl');
const platform = resolve(process.argv[3] ?? 'D:/MyWebSite/vxture/framework-pf00-authority');
const app = join(product,'portals/app');
const loader = pathToFileURL(join(app,'node_modules/tsx/dist/loader.mjs')).href;
const inputs = {
  product: ['portals/app/app/auth/lib/session.ts','portals/app/app/auth/lib/session-store.ts','portals/app/app/auth/lib/oidc.ts',
    'portals/app/app/auth/login/route.ts','portals/app/app/auth/callback/route.ts','portals/app/app/auth/backchannel-logout/route.ts',
    'portals/app/app/auth/events/route.ts','portals/app/app/auth/session-events-client.ts','portals/app/app/auth/lib/workspace-session.ts',
    'portals/app/app/lib/s2s-token.ts','portals/app/app/entitlement/product-authority.ts','portals/app/app/entitlement/platform-client.ts',
    'portals/app/app/entitlement/platform-resolver.ts','portals/app/app/entitlement/types.ts','portals/app/app/entitlement/workspace-authority.ts',
    'portals/app/app/api/access/route.ts','portals/app/app/access/product-gate.tsx'],
  platform: ['bff/platform-api/src/routers/platform-entitlements.router.ts','bff/platform-api/src/routers/platform-product-access.router.ts',
    'bff/platform-api/src/routers/platform-product-roster.router.ts','bff/platform-api/src/authn/platform-auth.guard.ts',
    'bff/platform-api/src/authn/s2s-scope.ts','bff/platform-api/src/platform/entitlement-view.ts',
    'docs/30-design/product_200_integration.md','docs/30-design/identity/080-rp-integration.md'],
};
const report = { schemaVersion:1, checkedAt:new Date().toISOString(), scope:'PF03 reference-source review; not framework extraction or live acceptance',
  sources:[], probeResults:[], regressions:{}, extractionReady:false, live:'not-run', blockers:[] };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for(const [repository,files] of Object.entries(inputs)) for(const path of files) {
  const directory = repository === 'product' ? product : platform;
  const raw = await readFile(resolve(directory,path));
  const revision = spawnSync('git',['rev-parse','HEAD'],{cwd:directory,encoding:'utf8',windowsHide:true});
  assert.equal(revision.status,0);
  report.sources.push({repository,path,head:revision.stdout.trim(),workingTreeSha256:hash(raw),lfSha256:hash(raw.toString('utf8').replaceAll('\r\n','\n')),evidence:'source-only-not-deployment'});
}
const probe = spawnSync(process.execPath,['--import',loader,join(root,'scripts/pf03/source-probe.mjs'),app],
  {cwd:app,encoding:'utf8',windowsHide:true,timeout:30000});
assert.equal(probe.status,0,`Offline audit probe failed to execute: ${probe.stderr}`);
const result = JSON.parse(probe.stdout.trim());
report.probeResults = result.results;
const tests = ['auth/lib/oidc','auth/lib/session','auth/lib/sso','auth/lib/claims','auth/lib/pkce','auth/lib/return-to',
  'entitlement/platform-client','entitlement/product-authority','entitlement/types','entitlement/quota',
  'access/types','access/entry-policy','framework/agent-session','lib/s2s-token'].map(p=>'app/'+p+'.test.ts');
const suite = spawnSync(process.execPath,['--import',loader,'--test',...tests],{cwd:app,encoding:'utf8',windowsHide:true,timeout:60000});
const summary = suite.stdout + suite.stderr;
for(const label of ['tests','pass','fail','skipped']) report.regressions[label] = Number(summary.match(new RegExp(`(?:# |\\u2139 )${label} (\\d+)`))?.[1] ?? -1);
report.regressions.exitCode = suite.status;
report.regressions.passed = suite.status === 0 && report.regressions.fail === 0 && report.regressions.skipped === 0;
report.blockers = report.probeResults.filter(r=>r.blocksPF03).map(r=>r.id);
report.blockers.push('authenticated-product-environment-unverified','platform-deployment-unverified');
report.harnessSha256 = hash((await readFile(join(root,'scripts/pf03/source-probe.mjs'),'utf8')).replaceAll('\r\n','\n'));
report.runnerSha256 = hash((await readFile(join(root,'scripts/verify-pf03-audit.mjs'),'utf8')).replaceAll('\r\n','\n'));
assertPF03Audit(report);
const out = join(root,'output/pf03');await mkdir(out,{recursive:true});
await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
await writeFile(join(out,'regressions.txt'),summary);
console.log(JSON.stringify({regressions:report.regressions,probes:report.probeResults.map(({id,boundaryPassed,observation})=>({id,boundaryPassed,observation})),extractionReady:report.extractionReady,report:'output/pf03/report.json'},null,2));
process.exitCode = report.extractionReady ? 0 : 1;
