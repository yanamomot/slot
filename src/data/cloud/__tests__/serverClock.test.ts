import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { CLOCK_SET_AFTER_MS } from '@/config';

import {
  forgetServerClock,
  measureServerClock,
  serverClock,
  serverNow,
  serverTimeAtLeast,
  skewNow,
  subscribeServerClock,
} from '../serverClock';

const REST = 'https://example.test/rest/v1/rooms';
const SERVER = 'Tue, 15 Dec 2026 08:15:00 GMT';
const AHEAD_MS = 60 * 60 * 1000;

const answering = (date: string | null) =>
  measureServerClock(async () => new Response(null, { headers: date === null ? {} : { date } }));

describe('measureServerClock', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: Date.parse(SERVER) + AHEAD_MS });
  });
  afterEach(() => {
    forgetServerClock();
    jest.useRealTimers();
  });

  it('notes how far the phone is from the server and tells who listens', async () => {
    const listener = jest.fn();
    const stop = subscribeServerClock(listener);
    await answering(SERVER)(REST);
    expect(skewNow(serverClock())).toBe(AHEAD_MS);
    expect(serverNow()).toBe(Date.parse(SERVER));
    forgetServerClock();
    expect(serverClock()).toBeNull();
    expect(serverNow()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
  });

  it('replaces the measurement once the clock is right again', async () => {
    await answering(SERVER)(REST);
    jest.setSystemTime(Date.parse(SERVER));
    await answering(SERVER)(new URL(REST));
    expect(skewNow(serverClock())).toBe(0);
  });

  it('leaves out stored files, which may come from a cache, and answers with no date', async () => {
    await answering(SERVER)('https://example.test/storage/v1/object/releases/version.json');
    await answering(null)(REST);
    expect(serverClock()).toBeNull();
  });

  it('keeps the measurement while time simply passes', async () => {
    await answering(SERVER)(REST);
    jest.advanceTimersByTime(AHEAD_MS);
    expect(skewNow(serverClock())).toBe(AHEAD_MS);
    expect(serverNow()).toBe(Date.parse(SERVER) + AHEAD_MS);
  });

  it('drops the measurement once the clock is set by hand, with no answer of the cloud since', async () => {
    await answering(SERVER)(REST);
    // The phone's clock is put right; the steady clock does not move.
    jest.setSystemTime(Date.parse(SERVER));
    expect(skewNow(serverClock())).toBeNull();
    expect(serverNow()).toBeNull();
  });
});

describe('skewNow', () => {
  const clock = { skew: AHEAD_MS, phoneAt: 1_000_000, steadyAt: 500 };

  it('keeps a small difference of the two clocks, and drops a larger one either way', () => {
    expect(skewNow(clock, clock.phoneAt + 5_000 + CLOCK_SET_AFTER_MS, 5_500)).toBe(AHEAD_MS);
    expect(skewNow(clock, clock.phoneAt + 5_000 + CLOCK_SET_AFTER_MS + 1, 5_500)).toBeNull();
    expect(skewNow(clock, clock.phoneAt - CLOCK_SET_AFTER_MS - 1, 500)).toBeNull();
  });

  it('keeps the measurement through a sleep, which moves both clocks alike', () => {
    const sleep = 8 * 60 * 60 * 1000;
    expect(skewNow(clock, clock.phoneAt + sleep, clock.steadyAt + sleep)).toBe(AHEAD_MS);
  });

  it('knows nothing without a measurement', () => {
    expect(skewNow(null, 0, 0)).toBeNull();
  });
});

describe('serverTimeAtLeast', () => {
  it('adds the steady time since the answer', () => {
    const clock = { skew: AHEAD_MS, phoneAt: 1_000_000, steadyAt: 500 };
    expect(serverTimeAtLeast(clock, 500)).toBe(1_000_000 - AHEAD_MS);
    expect(serverTimeAtLeast(clock, 5_500)).toBe(1_005_000 - AHEAD_MS);
  });
});
