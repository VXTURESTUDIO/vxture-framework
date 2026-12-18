import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
/** Check the entire cohort before the first publish; auth/network failure is not absence. */
export function assertVersionsAbsent(artifacts, view = (name, version) => execFileSync('npm', ['view', name + '@' + version, 'version', '--json', '--registry=https://npm.pkg.github.com'], { encoding: 'utf8', stdio: 'pipe', windowsHide: true })) {
  for (const item of artifacts) {
    let missing = false;
    try { view(item.name, item.version); }
    catch (error) {
      try { missing = JSON.parse(String(error.stdout)).error?.code === 'E404'; } catch { /* Unknown failure blocks. */ }
      assert.ok(missing, 'Cannot verify immutable registry version absence');
    }
    assert.ok(missing, 'Version already exists; immutable cohort must not be overwritten');
  }
}
