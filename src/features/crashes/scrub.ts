import type { Breadcrumb, ErrorEvent } from '@sentry/react-native';

// A Ukrainian number as it can show up in an error: +380671234567, 380671234567, 0671234567,
// "067 123 45 67" or "067-123-45-67". A patient's phone never leaves the phone in a crash report.
const PHONE = /(?:\+?38)?0\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/g;
const HIDDEN_PHONE = '***';

// Breadcrumbs kept in a report: where the app was and when it went to the background. Taps carry the
// labels on screen, console lines and requests can carry a patient's name or number, so they stay out.
const KEPT_CATEGORIES: ReadonlySet<string> = new Set(['navigation', 'app.lifecycle', 'device.event']);

export const hidePhones = (text: string): string => text.replace(PHONE, HIDDEN_PHONE);

const hidePhonesIn = (text: string | undefined): string | undefined =>
  text === undefined ? undefined : hidePhones(text);

/** A breadcrumb fit for a report, its message without phones, or null to leave it out. */
export const keepBreadcrumb = (breadcrumb: Breadcrumb): Breadcrumb | null =>
  breadcrumb.category !== undefined && KEPT_CATEGORIES.has(breadcrumb.category)
    ? { ...breadcrumb, message: hidePhonesIn(breadcrumb.message) }
    : null;

/** The event as it may leave the phone: phones hidden in its message, exceptions and breadcrumbs. */
export const scrubEvent = (event: ErrorEvent): ErrorEvent => ({
  ...event,
  message: hidePhonesIn(event.message),
  exception: event.exception && {
    ...event.exception,
    values: event.exception.values?.map((value) => ({ ...value, value: hidePhonesIn(value.value) })),
  },
  breadcrumbs: event.breadcrumbs?.flatMap((breadcrumb) => keepBreadcrumb(breadcrumb) ?? []),
});
