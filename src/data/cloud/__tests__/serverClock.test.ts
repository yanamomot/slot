import { describe, expect, it, jest } from '@jest/globals';

import { CLOCK_WARNING_SKEW_MS } from '@/config';

import { isPhoneClockWrong, noteServerDate, onPhoneClockChange, watchingServerClock } from '../serverClock';

const SERVER = 'Tue, 15 Dec 2026 08:00:00 GMT';
const AT = Date.parse(SERVER);

describe('the phone clock check', () => {
  it('warns when the clock is far ahead or behind, and stops once it is right', () => {
    const changed = jest.fn();
    const stop = onPhoneClockChange(changed);
    noteServerDate(SERVER, AT + CLOCK_WARNING_SKEW_MS);
    expect(isPhoneClockWrong()).toBe(false);
    noteServerDate(SERVER, AT + CLOCK_WARNING_SKEW_MS + 1);
    expect(isPhoneClockWrong()).toBe(true);
    noteServerDate(null, AT);
    noteServerDate('not a date', AT);
    expect(isPhoneClockWrong()).toBe(true);
    noteServerDate(SERVER, AT);
    expect(isPhoneClockWrong()).toBe(false);
    noteServerDate(SERVER, AT - CLOCK_WARNING_SKEW_MS - 1);
    expect(isPhoneClockWrong()).toBe(true);
    expect(changed).toHaveBeenCalledTimes(3);
    stop();
  });

  it('reads the time of every answer and passes the answer on', async () => {
    const answer = new Response('', { headers: { date: new Date().toUTCString() } });
    const fetched = await watchingServerClock(() => Promise.resolve(answer))('https://example.test');
    expect(fetched).toBe(answer);
    expect(isPhoneClockWrong()).toBe(false);
  });
});
