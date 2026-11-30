import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertContextPin, assertContextReference } from '../scripts/context-reference.mjs';

const pin = JSON.parse(readFileSync('docs/30-design/22-platform-contract-pin.json', 'utf8'));
test('reviewed M2 source pin does not claim deployment verification', () => assertContextPin(pin));
const server = '@Controller("oidc/operations") @Post("context") ' + pin.responseKeys.join(' ');
const client = "this.request('/oidc/operations/context',credential) " + pin.responseKeys.join(' ');
const fixturePin = { ...pin, platform: { ...pin.platform, sha256Lf: createHash('sha256').update(server).digest('hex') } };
test('matching pinned source and consumer pass reference checks', () => assertContextReference(fixturePin, server, client));
test('historical proposal cannot replace the active consumer endpoint', () => assert.throws(() => assertContextReference(fixturePin, server, client.replace('/context', '/cost-context'))));
test('platform source changes invalidate the exact source pin', () => assert.throws(() => assertContextReference(fixturePin, server + ' changed', client), /reviewed commit/));
test('missing consumer response field is rejected', () => assert.throws(() => assertContextReference(fixturePin, server, client.replace('resource_availability', '')), /Client response/));
test('source review cannot be relabelled as production proof', () => assert.throws(() => assertContextPin({ ...pin, productionVerified: true })));
