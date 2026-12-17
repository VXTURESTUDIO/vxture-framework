import assert from 'node:assert/strict';
import { setTimeout } from 'node:timers/promises';

export async function waitForRedis(command) {
  let failure;
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      assert.equal(await command('PING'), 'PONG');
      return;
    } catch (error) {
      failure = error;
    }
    await setTimeout(100);
  }
  throw new Error('Redis fixture did not become ready', { cause: failure });
}
