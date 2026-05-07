import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { raceWithTimeout } from '#src/shared/readiness/race-with-timeout.ts';

describe('raceWithTimeout', () => {
  it('resolves when promise finishes before timeout', async () => {
    const result = await raceWithTimeout(Promise.resolve(42), 1000);
    assert.equal(result, 42);
  });

  it('rejects when promise exceeds timeout', async () => {
    await assert.rejects(
      () =>
        raceWithTimeout(
          new Promise<number>((resolve) => {
            setTimeout(() => resolve(1), 200);
          }),
          20,
        ),
      /Timeout after 20ms/,
    );
  });
});
