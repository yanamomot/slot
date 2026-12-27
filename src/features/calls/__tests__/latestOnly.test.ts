import { describe, expect, it } from '@jest/globals';

import { latestOnly } from '../latestOnly';

const deferred = <T>() => {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

describe('latestOnly', () => {
  it('drops an older answer that comes after a newer reading was started', async () => {
    const newestOnly = latestOnly();
    const older = deferred<string>();
    const newer = deferred<string>();
    const first = newestOnly(older.promise);
    const second = newestOnly(newer.promise);
    newer.resolve('newer');
    older.resolve('older');
    await expect(first).resolves.toBeNull();
    await expect(second).resolves.toBe('newer');
  });
});
