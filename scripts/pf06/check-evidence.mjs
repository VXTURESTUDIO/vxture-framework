import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {getConsumer,root,digest} from '../pf01/helpers.mjs';
const packed=await getConsumer(),directory=resolve(root,'output/pf06');
function base(r){assert.equal(r.schemaVersion,1);assert.equal(r.passed,true);assert.equal(r.inputDigest,packed.inputDigest);assert.equal(r.buildDigest,packed.buildDigest);const age=Date.now()-Date.parse(r.checkedAt);assert.ok(age>=-300000&&age<=86400000);}
const integration=JSON.parse(await readFile(resolve(directory,'packed-integration.json'),'utf8'));
base(integration);assert.equal(integration.cases.length,16);assert.equal(new Set(integration.cases).size,16);assert.equal(integration.redis,'7.4.11');assert.equal(integration.scope,'Signed mock authority and isolated real Redis; not live product authorization');
const report=JSON.parse(await readFile(resolve(directory,'browser.json'),'utf8'));
function browser(r){base(r);assert.equal(r.cases.length,6);assert.equal(r.preferences.length,27);assert.equal(r.negativeControls.length,3);assert.ok(r.negativeControls.every(n=>n.rejected===true));assert.equal(r.screenshots.length,3);assert.match(r.browser,/^\d+\.\d+\.\d+\.\d+$/);assert.equal(r.scope,'Packed DS17 read-only resource panels; no live authority or product migration');}
browser(report);
for(const shot of report.screenshots){assert.match(shot.file,/^resources-(1440|768|360)\.png$/);assert.equal(digest(await readFile(resolve(directory,shot.file))),shot.sha256);}
for(const mutate of [r=>r.passed=false,r=>r.cases.pop(),r=>r.preferences.pop(),r=>r.negativeControls.pop(),r=>r.inputDigest='stale',r=>r.scope='live accepted']){const bad=structuredClone(report);mutate(bad);assert.throws(()=>browser(bad));}
console.log('PF06 current packed authority/browser/screenshots and six evidence tamper controls passed.');
