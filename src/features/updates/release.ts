import { RELEASE_CHECK_EVERY_MS } from '@/config';

// version.json in the releases bucket: the newest APK and its Android version code. Read at start and on a later return to the app;
// an APK newer than the installed one is offered (13.9).

export type Release = { versionCode: number; apk: string };

/** The manifest as the developer uploaded it; anything else is a broken release, not "no update". */
export const parseRelease = (raw: unknown): Release => {
  if (typeof raw !== 'object' || raw === null) throw new Error('version.json is not an object');
  const versionCode: unknown = Reflect.get(raw, 'versionCode');
  const apk: unknown = Reflect.get(raw, 'apk');
  if (typeof versionCode !== 'number' || !Number.isInteger(versionCode) || versionCode < 1) {
    throw new Error('version.json has no whole positive versionCode');
  }
  if (typeof apk !== 'string' || !apk.endsWith('.apk') || apk.includes('/')) {
    throw new Error('version.json has no apk file name');
  }
  return { versionCode, apk };
};

/** Whether the release is newer than the APK on the phone. A build without a version code (a dev build
 * on some setups) is never offered an APK. */
export const isNewer = (release: Release, installed: string | null): boolean => {
  const code = installed === null ? NaN : Number(installed);
  return Number.isInteger(code) && release.versionCode > code;
};

/** Whether to ask the cloud for a new version again; `lastCheckedMs` is null before the first check. */
export const isCheckDue = (lastCheckedMs: number | null, nowMs: number): boolean =>
  lastCheckedMs === null || nowMs - lastCheckedMs >= RELEASE_CHECK_EVERY_MS;
