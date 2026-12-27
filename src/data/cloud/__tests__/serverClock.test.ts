import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { forgetServerClock, measureServerClock, serverClockSkew, subscribeServerClock } from '../serverClock';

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
    expect(serverClockSkew()).toBe(AHEAD_MS);
    forgetServerClock();
    expect(serverClockSkew()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
  });

  it('replaces the measurement once the clock is right again', async () => {
    await answering(SERVER)(REST);
    jest.setSystemTime(Date.parse(SERVER));
    await answering(SERVER)(new URL(REST));
    expect(serverClockSkew()).toBe(0);
  });

  it('leaves out stored files, which may come from a cache, and answers with no date', async () => {
    await answering(SERVER)('https://example.test/storage/v1/object/releases/version.json');
    await answering(null)(REST);
    expect(serverClockSkew()).toBeNull();
  });
});
