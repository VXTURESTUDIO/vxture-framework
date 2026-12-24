import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getConsumer,digest,root } from '../pf01/helpers.mjs';
const packed=await getConsumer(),directory=resolve(root,'output/pf05');
const report=JSON.parse(await readFile(resolve(directory,'report.json'),'utf8'));
function check(r){assert.equal(r.schemaVersion,1);assert.equal(r.passed,true);assert.equal(r.inputDigest,packed.inputDigest);assert.equal(r.buildDigest,packed.buildDigest);const age=Date.now()-Date.parse(r.checkedAt);assert.ok(age>=-300000&&age<=86400000);assert.equal(r.cases.length,24);assert.equal(r.preferences.length,27);assert.deepEqual(r.negativeControls,['launcher-outer','launcher-inner','group-gap','brand-underline','brand-size','brand-weight']);assert.equal(r.screenshots.length,3);assert.match(r.browser,/^\d+\.\d+\.\d+\.\d+$/);assert.equal(r.scope,'Packed product shell fixture with pinned DS; excludes live authority and vxtpl migration');}
check(report);
for(const item of report.screenshots){assert.match(item.file,/^shell-(1440|768|360)\.png$/);assert.equal(digest(await readFile(resolve(directory,item.file))),item.sha256);}
for(const mutate of [r=>r.passed=false,r=>r.cases.pop(),r=>r.preferences.pop(),r=>r.negativeControls.pop(),r=>r.buildDigest='stale',r=>r.scope='live accepted']){const changed=structuredClone(report);mutate(changed);assert.throws(()=>check(changed));}
console.log('PF05 packed shell evidence, screenshot hashes and six tamper controls passed.');
