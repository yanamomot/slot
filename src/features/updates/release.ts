import { RELEASE_CHECK_EVERY_MS } from '@/config';
import type { Release } from '@/data/release';
import { dayKeyOf, type DayKey } from '@/format/date';

// version.json in the releases bucket: the newest APK and its Android version code. Read at start and on a later return to the app;
// an APK newer than the installed one is offered (13.9).

/** Whether the release is newer than the APK on the phone. A build without a version code (a dev build
 * on some setups) is never offered an APK. */
export const isNewer = (release: Release, installed: string | null): boolean => {
  const code = installed === null ? NaN : Number(installed);
  return Number.isInteger(code) && release.versionCode > code;
};

/** Whether to ask the cloud for a new version again; `lastCheckedMs` is null before the first check. */
export const isCheckDue = (lastCheckedMs: number | null, nowMs: number): boolean =>
  lastCheckedMs === null || nowMs - lastCheckedMs >= RELEASE_CHECK_EVERY_MS;

/** «Пізніше» holds for the clinic's day it was tapped on: the app can stay in memory for weeks, so the
 * offer comes back the next day. */
export const isPutOff = (putOffOn: DayKey | null, now: string): boolean => putOffOn === dayKeyOf(now);
