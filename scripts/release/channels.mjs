import assert from 'node:assert/strict';
import { RELEASE_ACCEPTANCE } from './matrix.mjs';

export const RC_ACCEPTANCE = Object.freeze(['frameworkImplementation', 'packedConsumers', 'productIsolation', 'browserServerBoundary', 'candidateHostAcceptance']);
export const RC_DEFERRED = Object.freeze(RELEASE_ACCEPTANCE.filter(key => !RC_ACCEPTANCE.includes(key)));
export const STABLE_DEFERRED = Object.freeze(['realPlatformAcceptance']);
export const STABLE_ACCEPTANCE = Object.freeze(RELEASE_ACCEPTANCE.filter(key => !STABLE_DEFERRED.includes(key)));
/** A channel changes maturity evidence, never human authority or product permissions. */
export function releaseProfile(channel = 'stable', selection = 'all') {
  assert.ok(['stable', 'rc'].includes(channel), 'Unknown release channel');
  assert.ok(['all', 'app', 'ai'].includes(selection), 'Unknown release package selection');
  return Object.freeze({ channel, selection, acceptance: channel === 'rc' ? RC_ACCEPTANCE : STABLE_ACCEPTANCE,
    deferred: channel === 'rc' ? RC_DEFERRED : STABLE_DEFERRED, tag: channel === 'rc' ? 'rc' : 'latest',
    workflow: channel === 'rc' ? '.github/workflows/rc-validation.yml' : '.github/workflows/pl-final-validation.yml' });
}
export function releaseTarget() { return releaseProfile(process.env.FRAMEWORK_RELEASE_CHANNEL ?? 'stable', process.env.FRAMEWORK_RELEASE_PACKAGES ?? 'all'); }
export function assertChannelVersion(version, channel) {
  assert.ok(['rc', 'stable'].includes(channel), 'Unknown release channel');
  assert.ok(typeof version === 'string' && version !== '0.0.0' && !version.startsWith('0.0.0-'), 'Bootstrap version cannot publish');
  const base = '(?:0|[1-9][0-9]*)\\.(?:0|[1-9][0-9]*)\\.(?:0|[1-9][0-9]*)';
  assert.match(version, new RegExp('^' + base + (channel === 'rc' ? '-rc\\.(?:0|[1-9][0-9]*)' : '') + '$'), 'Version does not match release channel');
}
