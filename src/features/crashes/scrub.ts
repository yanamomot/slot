import type { Breadcrumb, ErrorEvent } from '@sentry/react-native';

// A Ukrainian number as it can show up in an error: +380671234567, 380671234567, 0671234567,
// "067 123 45 67" or "067-123-45-67"; or any other number written with its "+" and country code. A
// patient's phone never leaves the phone in a crash report.
const PHONE = /(?:\+?38)?0\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}|\+[1-9](?:[\s-]?\d){6,14}/g;
const HIDDEN_PHONE = '***';

// Breadcrumbs kept in a report: where the app was and when it went to the background. Taps carry the
// labels on screen, console lines and requests can carry a patient's name or number, so they stay out.
const KEPT_CATEGORIES: ReadonlySet<string> = new Set(['navigation', 'app.lifecycle', 'device.event']);

// A signed link to a release file carries its own pass, and an error of the download can quote it.
const LINK_TOKEN = /(token=)[^&\s"']+/g;

export const hidePrivate = (text: string): string => text.replace(PHONE, HIDDEN_PHONE).replace(LINK_TOKEN, '$1***');

const hidePrivateIn = (text: string | undefined): string | undefined =>
  text === undefined ? undefined : hidePrivate(text);

/** A breadcrumb fit for a report, its message without phones or tokens, or null to leave it out. */
export const keepBreadcrumb = (breadcrumb: Breadcrumb): Breadcrumb | null =>
  breadcrumb.category !== undefined && KEPT_CATEGORIES.has(breadcrumb.category)
    ? { ...breadcrumb, message: hidePrivateIn(breadcrumb.message) }
    : null;

/** The event as it may leave the phone: phones and link tokens hidden in its message, exceptions and breadcrumbs. */
export const scrubEvent = (event: ErrorEvent): ErrorEvent => ({
  ...event,
  message: hidePrivateIn(event.message),
  exception: event.exception && {
    ...event.exception,
    values: event.exception.values?.map((value) => ({ ...value, value: hidePrivateIn(value.value) })),
  },
  breadcrumbs: event.breadcrumbs?.flatMap((breadcrumb) => keepBreadcrumb(breadcrumb) ?? []),
});
