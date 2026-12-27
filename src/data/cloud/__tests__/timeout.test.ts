import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { fetchWithTimeout } from '../timeout';

const URL = 'https://cloud.test';
const LIMIT = 1000;

/** A request that never answers, and fails only when it is cancelled, as Expo's fetch does. */
const stalled: typeof fetch = (_input, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('Canceled')));
  });

describe('fetchWithTimeout', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('gives a stalled request up after the limit, as an AbortError', async () => {
    const failed = expect(fetchWithTimeout(stalled, LIMIT)(URL)).rejects.toMatchObject({ name: 'AbortError' });
    await jest.advanceTimersByTimeAsync(LIMIT);
    await failed;
  });

  it('keeps the limit on the reading of an answer that came', async () => {
    let signal: AbortSignal | null | undefined;
    const answered: typeof fetch = (_input, init) => {
      signal = init?.signal;
      return Promise.resolve(new Response('{}'));
    };
    await fetchWithTimeout(answered, LIMIT)(URL);
    expect(signal?.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(LIMIT);
    expect(signal?.aborted).toBe(true);
  });

  it('passes on any other failure as it is', async () => {
    const offline = new TypeError('Network request failed');
    const failing: typeof fetch = () => Promise.reject(offline);
    await expect(fetchWithTimeout(failing, LIMIT)(URL)).rejects.toBe(offline);
    expect(jest.getTimerCount()).toBe(0);
  });

  it("still cancels when the caller's own signal does", async () => {
    const caller = new AbortController();
    const failed = expect(fetchWithTimeout(stalled, LIMIT)(URL, { signal: caller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    caller.abort();
    await failed;
  });
});
