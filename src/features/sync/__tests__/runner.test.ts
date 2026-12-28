import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { AppError } from '@/data/appError';
import type { SyncOutcome } from '@/data/cloud/sync';

import { SYNC_FULL_RELOAD_AFTER_MS } from '@/config';

import { createSyncRunner, needsFullReload, type SyncStatus } from '../runner';

const DONE: SyncOutcome = { kind: 'done', sent: 1, rejected: 0, pulled: 0, requeued: 0 };
const AFTER_CHANGE = 1000;
const DELAYS = [5000, 30000];

/** A sync whose answers the test gives one by one, so it can see what runs while one is on its way. */
const scriptedSync = () => {
  const waiting: ((outcome: SyncOutcome) => void)[] = [];
  const sync = jest.fn(
    () =>
      new Promise<SyncOutcome>((resolve) => {
        waiting.push(resolve);
      }),
  );
  return {
    sync,
    answer: async (outcome: SyncOutcome) => {
      const resolve = waiting.shift();
      if (!resolve) throw new Error('No sync is running');
      resolve(outcome);
      // Lets the runner see the answer and start what comes next.
      await jest.advanceTimersByTimeAsync(0);
    },
  };
};

describe('createSyncRunner', () => {
  let statuses: SyncStatus[];
  let script: ReturnType<typeof scriptedSync>;
  let runner: ReturnType<typeof createSyncRunner>;
  const last = () => statuses.at(-1);

  beforeEach(() => {
    jest.useFakeTimers({ now: 0 });
    statuses = [];
    script = scriptedSync();
    runner = createSyncRunner({
      sync: script.sync,
      lastSyncedAt: null,
      onStatus: (status) => statuses.push(status),
      onError: (error) => {
        throw error;
      },
      afterChangeMs: AFTER_CHANGE,
      retryDelaysMs: DELAYS,
      now: () => Date.now(),
    });
  });
  afterEach(() => {
    runner.stop();
    jest.useRealTimers();
  });

  it('syncs now, and records when it went through', async () => {
    runner.syncNow();
    expect(last()?.running).toBe(true);
    await jest.advanceTimersByTimeAsync(200);
    await script.answer(DONE);
    expect(last()).toEqual({ running: false, problem: null, detail: null, problemSince: null, lastSyncedAt: 200 });
  });

  it('waits after a change, so a burst of changes syncs once', async () => {
    runner.afterChange();
    await jest.advanceTimersByTimeAsync(AFTER_CHANGE / 2);
    runner.afterChange();
    await jest.advanceTimersByTimeAsync(AFTER_CHANGE / 2);
    expect(script.sync).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(AFTER_CHANGE / 2);
    expect(script.sync).toHaveBeenCalledTimes(1);
  });

  it('runs once more after a sync when a change came during it', async () => {
    runner.syncNow();
    runner.afterChange();
    runner.syncNow();
    expect(script.sync).toHaveBeenCalledTimes(1);
    await script.answer(DONE);
    expect(script.sync).toHaveBeenCalledTimes(2);
    await script.answer(DONE);
    expect(script.sync).toHaveBeenCalledTimes(2);
  });

  it('tries an unreachable cloud again after growing pauses, a limited number of times', async () => {
    runner.syncNow();
    await script.answer({ kind: 'offline' });
    expect(last()).toMatchObject({ problem: 'offline', problemSince: 0 });

    await jest.advanceTimersByTimeAsync(DELAYS[0] ?? 0);
    expect(script.sync).toHaveBeenCalledTimes(2);
    await script.answer({ kind: 'cloudDown' });
    expect(last()).toMatchObject({ problem: 'cloudDown', problemSince: 0 });

    await jest.advanceTimersByTimeAsync(DELAYS[1] ?? 0);
    expect(script.sync).toHaveBeenCalledTimes(3);
    await script.answer({ kind: 'offline' });
    await jest.advanceTimersByTimeAsync(10 * (DELAYS[1] ?? 0));
    expect(script.sync).toHaveBeenCalledTimes(3);

    // The network is back: at once, and the problem is over.
    runner.syncNow();
    await script.answer(DONE);
    expect(last()).toMatchObject({ problem: null, problemSince: null });
  });

  it('does not retry by itself when a person is needed', async () => {
    runner.syncNow();
    await script.answer({ kind: 'signedOut' });
    expect(last()?.problem).toBe('signedOut');
    runner.syncNow();
    await script.answer({ kind: 'done', sent: 3, rejected: 1, pulled: 0, requeued: 0 });
    expect(last()?.problem).toBe('failed');
    await jest.advanceTimersByTimeAsync(10 * (DELAYS[1] ?? 0));
    expect(script.sync).toHaveBeenCalledTimes(2);
  });

  it('keeps what an invalid pull said until a sync goes through', async () => {
    runner.syncNow();
    await script.answer({ kind: 'invalid', message: 'services read refused, 42703' });
    expect(last()).toMatchObject({ problem: 'failed', detail: 'services read refused, 42703' });
    runner.syncNow();
    await script.answer(DONE);
    expect(last()).toMatchObject({ problem: null, detail: null });
  });

  it('hands a sync that threw to onError', async () => {
    const errors: Error[] = [];
    const broken = createSyncRunner({
      sync: () => Promise.reject(new Error('bug')),
      lastSyncedAt: null,
      onStatus: () => undefined,
      onError: (error) => errors.push(error),
      afterChangeMs: AFTER_CHANGE,
      retryDelaysMs: DELAYS,
      now: () => Date.now(),
    });
    broken.syncNow();
    await jest.advanceTimersByTimeAsync(0);
    expect(errors.map(({ message }) => message)).toEqual(['bug']);
    broken.stop();
  });

  it('keeps the remembered time of the last sync through a failed one, and gives it to the sync', async () => {
    const remembered = 42;
    const seen: (number | null)[] = [];
    const kept: SyncStatus[] = [];
    const offline = createSyncRunner({
      sync: (lastSyncedAt) => {
        seen.push(lastSyncedAt);
        return Promise.resolve({ kind: 'offline' });
      },
      lastSyncedAt: remembered,
      onStatus: (status) => kept.push(status),
      onError: (error) => {
        throw error;
      },
      afterChangeMs: AFTER_CHANGE,
      retryDelaysMs: [],
      now: () => Date.now(),
    });
    offline.syncNow();
    await jest.advanceTimersByTimeAsync(0);
    expect(seen).toEqual([remembered]);
    expect(kept.map(({ lastSyncedAt }) => lastSyncedAt)).toEqual([remembered, remembered]);
    offline.stop();
  });
});

describe('needsFullReload', () => {
  it('reads everything again only after more than the time the cloud keeps deletions', () => {
    expect(needsFullReload(null, SYNC_FULL_RELOAD_AFTER_MS * 2)).toBe(false);
    expect(needsFullReload(0, SYNC_FULL_RELOAD_AFTER_MS)).toBe(false);
    expect(needsFullReload(0, SYNC_FULL_RELOAD_AFTER_MS + 1)).toBe(true);
  });

  it('shows a sync that threw as not saved, and keeps when the trouble began', async () => {
    const seen: SyncStatus[] = [];
    const onError = jest.fn();
    const thrown = new AppError('queued-row-missing', 'Queued patients p1 is not in the local database');
    const failing = createSyncRunner({
      sync: () => Promise.reject(thrown),
      lastSyncedAt: 100,
      problemSince: 50,
      onStatus: (status) => seen.push(status),
      onError,
      afterChangeMs: AFTER_CHANGE,
      retryDelaysMs: DELAYS,
      now: () => Date.now(),
    });
    failing.syncNow();
    await jest.advanceTimersByTimeAsync(0);
    expect(seen.at(-1)).toEqual({
      running: false,
      problem: 'failed',
      detail: 'the sync stopped on an error: queued-row-missing',
      problemSince: 50,
      lastSyncedAt: 100,
    });
    expect(onError).toHaveBeenCalledWith(thrown);
    failing.stop();
  });
});
