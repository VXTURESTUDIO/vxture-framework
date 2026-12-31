import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { validateHeaderMode, safeShellHref, validateShellDestinations } from '../packages/framework/dist/shell/index.js';
const contract = JSON.parse(await readFile(new URL('../docs/30-design/61-header-modes.json', import.meta.url), 'utf8'));
test('all reviewed Header modes pass executable implementation contract', () => { for (const mode of contract.modes) validateHeaderMode(mode); });
for (const [label, change] of [
  ['overlapping long region', m => { m.region = { from:'G4',to:'G7',componentKey:'editor',overflow:'horizontal-scroll' }; }],
  ['login action', m => { m.buttons = [{ id:'login',labelKey:'header.login',functionKey:'login' }]; }],
  ['arbitrary action content', m => { m.buttons = [{ id:'help',labelKey:'header.help',functionKey:'help',children:'unsafe' }]; }],
  ['nonboolean visibility', m => { m.visible.G4 = null; }],
  ['missing search conflict', m => { m.region={from:'G4',to:'G5',componentKey:'editor',overflow:'horizontal-scroll'};m.visible.G4=false;m.visible.G5=false; }],
]) test('Header rejects ' + label, () => { const mode=structuredClone(contract.modes[0]);change(mode);assert.throws(()=>validateHeaderMode(mode)); });
test('catalog rejects cross-plane, auth and unsafe destinations', () => {
  const entry={id:'home',label:'Home',plane:'customer',href:'/home'};
  validateShellDestinations([entry],'customer');
  for(const href of ['javascript:x','//evil','/operations','/operations/settings','/auth/login','/gate','/%2f%2fevil'])assert.throws(()=>validateShellDestinations([{...entry,href}],'customer'));
  assert.throws(()=>validateShellDestinations([{...entry,plane:'workforce'}],'customer'));
  assert.throws(()=>validateShellDestinations([{...entry,plane:'workforce'}],'workforce'));
  assert.throws(()=>validateShellDestinations([entry,entry],'customer'));
  assert.equal(safeShellHref('/home?view=work'),'/home?view=work');
});

test('shared business shell destinations use the same exact plane selector as login', () => {
  const policy = [{ prefix: '/shared-work', parameter: 'as' }];
  for (const plane of ['customer','workforce']) {
    const entry = {id:'work',label:'Work',plane,href:'/shared-work?as=' + plane};
    validateShellDestinations([entry],plane,policy);
    for (const href of ['/shared-work','/shared-work?as=unknown','/shared-work?as=customer&as=workforce']) {
      assert.throws(() => validateShellDestinations([{...entry,href}],plane,policy));
    }
  }
});
