// version.json in the releases bucket: the newest APK and its Android version code.

import { z } from 'zod';

const RELEASE = z.object({
  versionCode: z.int().min(1),
  apk: z.string().refine((name) => name.endsWith('.apk') && !name.includes('/'), { message: 'not an APK file name' }),
});

export type Release = z.infer<typeof RELEASE>;

/** The manifest as the developer uploaded it; anything else is a broken release, not "no update". */
export const parseRelease = (raw: unknown): Release => {
  const parsed = RELEASE.safeParse(raw);
  if (!parsed.success) throw new Error(`version.json is broken: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
};
