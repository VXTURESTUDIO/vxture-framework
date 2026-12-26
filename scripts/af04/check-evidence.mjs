import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {resolve,relative,isAbsolute} from 'node:path';
import {root,inputDigest,buildDigest,digest} from '../pf01/helpers.mjs';
const out=resolve(root,'output/af04'),report=JSON.parse(await readFile(resolve(out,'report.json'),'utf8'));
const input=await inputDigest(),build=await buildDigest();
function check(r){assert.equal(r.passed,true);assert.equal(r.types,true);assert.equal(r.controllerTests,8);assert.equal(r.inputDigest,input);assert.equal(r.buildDigest,build);
 assert.equal(r.scope,'AF04 packed controlled UI and generic App host; no model, product migration or live authority');
 assert.deepEqual(r.cases.filter(c=>typeof c==='string'),['three-presentations-preserve-ai-and-product-drafts','ds-width-preserves-draft','ime-newline-and-synchronous-duplicate-submit-lock','unknown-write-preserves-draft-no-replay','scope-plane-switch-hides-private-content-until-revalidated','searchable-controlled-history','escaped-message-and-single-confirmation','expired-confirmation-has-no-decision-actions','cancel-request-not-terminal-close-does-not-cancel','drawer-focus-trap-return-and-page-inert','transcript-follows-unless-user-reads-earlier-messages']);
 const combinations=r.cases.filter(c=>typeof c==='object');assert.equal(combinations.length,81);assert.equal(new Set(combinations.map(c=>[c.width,c.mode,c.density,c.font].join(':'))).size,81);
 for(const c of combinations){assert.ok(c.metrics.expectedButtonHeight>0);assert.equal(c.metrics.buttonHeight,c.metrics.expectedButtonHeight);assert.equal(c.metrics.overflow,false);assert.equal(c.metrics.localOverflow,false);}
 assert.deepEqual(r.negativeControls,['wrong-button-height-detected']);assert.equal(r.screenshots.length,3);assert.equal(r.artifacts.length,2);assert.equal(r.dsArtifacts.length,3);
 assert.deepEqual(r.sourceNegativeControls,['late-lease-rejection','revoked-context-rejection','dirty-draft-protection']);
 const age=Date.now()-Date.parse(r.checkedAt);assert.ok(age>=-300000&&age<=86400000);
}
check(report);
for(const a of [...report.artifacts,...report.dsArtifacts]){const rel=relative(out,a.path);assert.ok(rel&&!isAbsolute(rel)&&!rel.startsWith('..'));assert.equal(digest(await readFile(a.path)),a.sha256);}
for(const a of report.screenshots){assert.match(a.file,/^panel-(1440|768|390)\.png$/);assert.equal(digest(await readFile(resolve(out,a.file))),a.sha256);}
assert.equal(digest(await readFile(resolve(out,'consumer.js'))),report.bundleSha256);assert.equal(digest(await readFile(resolve(out,'consumer.css'))),report.cssSha256);
for(const mutate of [r=>r.passed=false,r=>r.types=false,r=>r.controllerTests=0,r=>r.cases.pop(),r=>r.inputDigest='stale',r=>r.negativeControls=[],r=>r.scope='live authorized']){const bad=structuredClone(report);mutate(bad);assert.throws(()=>check(bad));}
console.log('AF04 packed UI/host artifacts, freshness and seven evidence tamper controls passed.');
