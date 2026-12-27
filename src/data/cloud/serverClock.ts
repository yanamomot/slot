// How far the phone's clock is from the server's, taken from the `Date` header of the cloud's latest
// answer. Kept in memory only: the clock can be set again at any time, so an old measurement is dropped.

/** Only the database's answers: a stored file may come from the phone's HTTP cache with an old date. */
const MEASURED_PATH = '/rest/v1/';

/** Phone time minus server time (ms), or null before any answer of the cloud. */
let skew: number | null = null;
const listeners = new Set<() => void>();

const setSkew = (next: number | null) => {
  skew = next;
  for (const listener of listeners) listener();
};

export const serverClockSkew = (): number | null => skew;

export const forgetServerClock = () => setSkew(null);

export const subscribeServerClock = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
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
    const serverNow = Date.parse(date);
    if (Number.isNaN(serverNow)) console.warn('The cloud answered with an unreadable date', date);
    else setSkew(Date.now() - serverNow);
    return response;
  };
