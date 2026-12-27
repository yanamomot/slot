import { RELEASE_LINK_SECONDS, RELEASE_MANIFEST, RELEASES_BUCKET } from '@/config';
import { reportError } from '@/features/crashes/reportProblem';
import { parseRelease, type Release } from '@/features/updates/release';

import { networkFetch, supabase } from './supabase';

// The releases bucket (specification: updates). Only a user listed in app_users may read it, so every
// file is fetched through a short signed link made with her session.

/** Storage answers "not found" both for a missing file and for one the session may not read. */
const isNotFound = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) return false;
  const status: unknown = Reflect.get(error, 'status');
  const code: unknown = Reflect.get(error, 'code');
  const message: unknown = Reflect.get(error, 'message');
  return status === 404 || code === 'NoSuchKey' || message === 'Object not found';
};

/** A signed link to a file of the bucket, or null when there is no such file. */
const linkTo = async (path: string): Promise<string | null> => {
  const { data, error } = await supabase.storage.from(RELEASES_BUCKET).createSignedUrl(path, RELEASE_LINK_SECONDS);
  if (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
  return data.signedUrl;
};

/** The release the developer published last; null while nothing has been published yet. */
export const latestRelease = async (): Promise<Release | null> => {
  const link = await linkTo(RELEASE_MANIFEST);
  if (link === null) return null;
  const response = await networkFetch(link);
  if (!response.ok) throw new Error(`version.json answered ${response.status}`);
  const manifest = await response.text();
  try {
    return parseRelease(JSON.parse(manifest));
  } catch (error: unknown) {
    // A release uploaded wrong, unlike no internet: only the developer can put it right.
    reportError('version.json is broken', error);
    throw error;
  }
};

/** A link to download the release's APK. */
export const apkLink = async (release: Release): Promise<string> => {
  const link = await linkTo(release.apk);
  if (link === null) throw new Error(`${release.apk} named in version.json is not in the bucket`);
  return link;
};
