import { describe, expect, it } from '@jest/globals';

import { createSerial } from '../serial';

describe('createSerial', () => {
  it('starts a task only after the one before it is over', async () => {
    const serial = createSerial();
    const done: string[] = [];
    let finishSync: () => void = () => {};
    const sync = serial(async () => {
      await new Promise<void>((resolve) => (finishSync = resolve));
      done.push('sync');
    });
    const wipe = serial(async () => {
      done.push('wipe');
    });

    await new Promise(process.nextTick);
    expect(done).toEqual([]);
    finishSync();
    await Promise.all([sync, wipe]);
    expect(done).toEqual(['sync', 'wipe']);
  });

  it('gives a failure to its caller and goes on', async () => {
    const serial = createSerial();
    const failed = serial(() => Promise.reject(new Error('disk full')));
    const next = serial(async () => 'ran');

    await expect(failed).rejects.toThrow('disk full');
    await expect(next).resolves.toBe('ran');
  });
});
