import { CLOCK_WARNING_SKEW_MS } from '@/config';

// Whether the phone's clock is clearly wrong (docs: code, reliability): a wrong clock silently changes
// what counts as today, past and free. Every answer of the cloud carries the server's time, so each one
// checks the clock again; without internet the last check stays.

let wrong = false;
const listeners = new Set<() => void>();

/** Compares the phone's time with the `date` header of an answer; an answer without one changes nothing. */
export const noteServerDate = (header: string | null, phoneNow: number): void => {
  const server = header === null ? Number.NaN : Date.parse(header);
  if (!Number.isFinite(server)) return;
  const next = Math.abs(phoneNow - server) > CLOCK_WARNING_SKEW_MS;
  if (next === wrong) return;
  wrong = next;
  listeners.forEach((listener) => listener());
};

export const isPhoneClockWrong = (): boolean => wrong;

export const onPhoneClockChange = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** `fetch` that checks the phone's clock against every answer. */
export const watchingServerClock =
  (fetchImpl: typeof fetch): typeof fetch =>
  async (input, init) => {
    const response = await fetchImpl(input, init);
    noteServerDate(response.headers.get('date'), Date.now());
    return response;
  };
