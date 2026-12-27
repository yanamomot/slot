// version.json in the releases bucket: the newest APK and its Android version code.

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
