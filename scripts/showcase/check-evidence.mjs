import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {root,digest,inputDigest,buildDigest} from '../pf01/helpers.mjs';
const report=JSON.parse(await readFile(resolve(root,'output/showcase/report.json'),'utf8'));
const input=await inputDigest(),build=await buildDigest();
function check(r){assert.equal(r.schemaVersion,1);assert.equal(r.passed,true);assert.equal(r.inputDigest,input);assert.equal(r.buildDigest,build);assert.equal(r.cases.length,25);assert.equal(new Set(r.cases).size,25);assert.ok(r.cases.includes('workforce-standard-tools-without-scope-at-850-and-390'));assert.ok(r.cases.includes('grouped-settings-navigation-desktop-mobile'));assert.ok(r.cases.includes('standard-settings-opens-new-tab-in-both-planes'));assert.equal(r.screenshots.length,3);assert.deepEqual(r.negativeControls,['non-ds-title-size-rejected']);const age=Date.now()-Date.parse(r.checkedAt);assert.ok(age>=-300000&&age<=86400000);assert.equal(r.scope,process.env.DS_CANDIDATE_ROOT?'Developer showcase using isolated candidate packages; sample transport only, not packed/live product acceptance':'Developer showcase using built framework and pinned DS; sample transport only, not packed/live product acceptance');}
check(report);
for(const s of report.screenshots){assert.match(s.file,/^overview-(1440|853|390)\.png$/);assert.equal(digest(await readFile(resolve(root,'output/showcase',s.file))),s.sha256);}
for(const mutate of [r=>r.passed=false,r=>r.cases.pop(),r=>r.inputDigest='stale',r=>r.negativeControls=[],r=>r.scope='live accepted']){const changed=structuredClone(report);mutate(changed);assert.throws(()=>check(changed));}
console.log('Showcase evidence freshness, screenshots and five tamper controls passed.');
