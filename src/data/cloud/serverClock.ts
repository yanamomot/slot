import DeviceClock from '@modules/device-clock/src/DeviceClockModule';

import { CLOCK_SET_AFTER_MS } from '@/config';

// How far the phone's clock is from the server's, taken from the `Date` header of the cloud's latest
// answer. Kept in memory only, with the time that has passed since by the phone's steady clock: once the
// phone's clock is set again, the two part, and the measurement no longer applies.

/** The steady clock: Android's elapsedRealtime, which counts the phone's sleep and is never set by hand.
 * performance.now() would stand still while the phone sleeps, so a sleep would look like a clock set. */
const steadyClock = (): number => DeviceClock.elapsedRealtimeMs();

/** Only the database's answers: a stored file may come from the phone's HTTP cache with an old date. */
const MEASURED_PATH = '/rest/v1/';

export type ServerClock = {
  /** Phone time minus server time (ms) at the answer. */
  skew: number;
  /** The phone's clock at the answer (ms). */
  phoneAt: number;
  /** The steady clock at the answer (`steadyClock`, ms): it never jumps when the clock is set. */
  steadyAt: number;
};

let measured: ServerClock | null = null;
const listeners = new Set<() => void>();

const setMeasured = (next: ServerClock | null) => {
  measured = next;
  for (const listener of listeners) listener();
};

/** The latest measurement, or null before any answer of the cloud; the same object until a new one. */
export const serverClock = (): ServerClock | null => measured;

export const forgetServerClock = () => setMeasured(null);

export const subscribeServerClock = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Phone time minus server time (ms) as it stands now, or null when it is not known: no answer yet, or the
 * phone's clock moved apart from the steady one since (set by hand, or by the network), so the old
 * measurement would judge a clock that is no longer there. A sleep moves both clocks alike.
 */
export const skewNow = (
  clock: ServerClock | null,
  phoneNow: number = Date.now(),
  steadyNow: number = steadyClock(),
): number | null => {
  if (clock === null) return null;
  const apart = phoneNow - clock.phoneAt - (steadyNow - clock.steadyAt);
  return Math.abs(apart) > CLOCK_SET_AFTER_MS ? null : clock.skew;
};

/** The server's time now (ms), by a measurement and the steady clock since. It holds after a clock set by
 * hand, when `skewNow` no longer does. The steady clock counts the phone's sleep, so this is the time
 * itself; "at least" keeps it safe should a phone's steady clock ever lag. */
export const serverTimeAtLeast = (clock: ServerClock, steadyNow: number = steadyClock()): number =>
  clock.phoneAt - clock.skew + (steadyNow - clock.steadyAt);

/** The server's time now (ms), as the latest answer of the cloud tells it; null when that is not known. */
export const serverNow = (): number | null => {
  const skew = skewNow(measured);
  return skew === null ? null : Date.now() - skew;
};

const urlOf = (input: Parameters<typeof fetch>[0]): string => {
  if (typeof input === 'string') return input;
  return 'url' in input ? input.url : input.href;
};

/** `fetch` that notes the server's time of each answer of the database on its way through. */
export const measureServerClock =
  (fetchImpl: typeof fetch): typeof fetch =>
  async (input, init) => {
    const response = await fetchImpl(input, init);
    const date = urlOf(input).includes(MEASURED_PATH) ? response.headers.get('date') : null;
    if (date === null) return response;
    const serverAt = Date.parse(date);
    if (Number.isNaN(serverAt)) console.warn('The cloud answered with an unreadable date', date);
    else {
      const phoneAt = Date.now();
      setMeasured({ skew: phoneAt - serverAt, phoneAt, steadyAt: steadyClock() });
    }
    return response;
  };
