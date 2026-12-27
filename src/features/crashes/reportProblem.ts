import * as Sentry from '@sentry/react-native';

// The failures the app handles itself: Sentry sees only crashes and errors a screen throws by itself, and
// nobody reads the console of a release build.

const reported = new Set<string>();

/**
 * A refusal that is no exception. `detail` is a table, an error code or field names, never a value of a
 * record. The same one goes to Sentry once per start of the app: the sync meets it again on every try.
 */
export const reportProblem = (what: string, detail: string) => {
  const message = `${what}: ${detail}`;
  console.error(message);
  if (reported.has(message)) return;
  reported.add(message);
  Sentry.captureMessage(message, 'error');
};

/** An error that was caught and handled; phones and link tokens in it are hidden before it leaves. */
export const reportError = (what: string, error: unknown) => {
  console.error(what, error);
  Sentry.captureException(error, { tags: { failure: what } });
};
