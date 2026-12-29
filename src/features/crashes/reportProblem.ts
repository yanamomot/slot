import * as Sentry from '@sentry/react-native';

import { logEvent } from './errorLog';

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
  logEvent(message);
  Sentry.captureMessage(message, 'error');
};

/**
 * An outcome the app expects and shows by itself, such as a change dropped as outdated. Each one goes to
 * the log and stays beside the next report as a breadcrumb, but makes no issue of its own. `detail` follows
 * the rule of `reportProblem`.
 */
export const noteExpected = (what: string, detail: string) => {
  const message = `${what}: ${detail}`;
  logEvent(message);
  Sentry.addBreadcrumb({ category: 'expected', level: 'warning', message });
};

/** The code or the name of an error (the app's own carry a code, `AppError`): its message can quote a
 * record, so it stays out of the log. */
export const kindOf = (error: unknown): string => {
  if (!(error instanceof Error)) return 'unknown';
  return 'code' in error && typeof error.code === 'string' ? error.code : error.name;
};

/** An error that was caught and handled; phones and link tokens in it are hidden before it leaves. */
export const reportError = (what: string, error: unknown) => {
  console.error(what, error);
  logEvent(`${what}: ${kindOf(error)}`);
  Sentry.captureException(error, { tags: { failure: what } });
};

/** `reportError` for a failure a timer or a retry meets again and again (the check of a call on the line
 * every few seconds): the same failure of the same kind goes to the log and Sentry once per start of the
 * app, so it does not crowd out every other line of the log. */
export const reportErrorOnce = (what: string, error: unknown) => {
  const key = `${what}: ${kindOf(error)}`;
  if (reported.has(key)) {
    console.error(what, error);
    return;
  }
  reported.add(key);
  reportError(what, error);
};
