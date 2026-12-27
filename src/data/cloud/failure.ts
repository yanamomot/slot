import type { CloudFailure } from './push';

// How a failed answer of the cloud is read, in one place for the sync, the access check and the sign-in.

/** The cloud answered but cannot serve now: a paused or broken project (5xx from its gateway), too many
 * requests (429) or a request that took too long (408). Worth trying again later; not a refusal. */
export const isCloudDownStatus = (status: number): boolean => status === 408 || status === 429 || status >= 500;

/** What a failed request means for the queue, from its HTTP status (the client gives 0 when there was
 * no answer at all). */
export const failureOf = (status: number, message: string): CloudFailure => {
  if (status === 0) return { kind: 'offline', message };
  // No valid session: the request went as anon, or the token is over.
  if (status === 401) return { kind: 'signedOut', message };
  if (isCloudDownStatus(status)) return { kind: 'cloudDown', message };
  return { kind: 'rejected', message };
};

// A Postgres SQLSTATE or a PostgREST code, the start of a failure's message.
const ERROR_CODE = /^(?:[0-9A-Z]{5}|PGRST\d+)(?=:)/;

/** The only part of a refusal that may leave the phone: the text after the code can quote a record. */
export const codeOf = (message: string): string => ERROR_CODE.exec(message)?.[0] ?? 'no code';
