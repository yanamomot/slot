/**
 * `fetch` that gives a request up after `ms`, the reading of its answer included: the limit stays armed
 * after the headers, and aborting a finished request does nothing. The failure is named AbortError,
 * which the Supabase client reads as no answer and does not retry by itself.
 */
export const fetchWithTimeout =
  (fetchImpl: typeof fetch, ms: number): typeof fetch =>
  async (input, init) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    const caller = init?.signal;
    if (caller?.aborted) controller.abort();
    else caller?.addEventListener('abort', () => controller.abort(), { once: true });
    try {
      return await fetchImpl(input, { ...init, signal: controller.signal });
    } catch (error: unknown) {
      clearTimeout(timer);
      if (!controller.signal.aborted) throw error;
      // Expo's fetch rejects a cancelled request with an error of its own name.
      throw Object.assign(new Error('The request was given up', { cause: error }), { name: 'AbortError' });
    }
  };
