import { File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';

import { NETWORK_TIMEOUT_MS } from '@/config';

// Getting a new APK onto the phone outside Google Play: download it into the app's cache, then hand it to
// Android's installer, which asks her to confirm (and, the first time, to allow installs from this app).

const APK_TYPE = 'application/vnd.android.package-archive';
// Intent.FLAG_GRANT_READ_URI_PERMISSION: lets the installer read the file through its content link.
const GRANT_READ = 1;

export type DownloadProgress = { done: number; total: number };

/**
 * Downloads the APK into the cache. Gives up once no byte has come for `NETWORK_TIMEOUT_MS` (weak Wi-Fi
 * can stall a download for good, and the download has no limit of its own) or when `cancel` is aborted
 * ("Пізніше"); either way the part downloaded is deleted and the promise rejects.
 */
export const downloadApk = async (
  url: string,
  name: string,
  onProgress: (progress: DownloadProgress) => void,
  cancel: AbortSignal,
): Promise<File> => {
  // An abort before the start never reaches a listener added later.
  if (cancel.aborted)
    throw Object.assign(new Error('The download was put off before it started'), { name: 'AbortError' });
  const target = new File(Paths.cache, name);
  const download = new AbortController();
  const giveUp = () => download.abort();
  let stall = setTimeout(giveUp, NETWORK_TIMEOUT_MS);
  cancel.addEventListener('abort', giveUp);
  try {
    return await File.downloadFileAsync(url, target, {
      idempotent: true,
      signal: download.signal,
      onProgress: ({ bytesWritten, totalBytes }) => {
        clearTimeout(stall);
        stall = setTimeout(giveUp, NETWORK_TIMEOUT_MS);
        onProgress({ done: bytesWritten, total: totalBytes });
      },
    });
  } catch (error) {
    if (target.exists) target.delete();
    throw error;
  } finally {
    clearTimeout(stall);
    cancel.removeEventListener('abort', giveUp);
  }
};

/** Takes the downloaded APKs out of the cache: at a start each of them is installed or will be downloaded
 * again. */
export const deleteDownloadedApks = () => {
  for (const item of Paths.cache.list()) {
    if (item instanceof File && item.name.endsWith('.apk')) item.delete();
  }
};

/** Opens Android's installer for the APK; resolves when she leaves it, installed or not. */
export const openInstaller = async (apk: File): Promise<void> => {
  await startActivityAsync('android.intent.action.VIEW', { data: apk.contentUri, flags: GRANT_READ, type: APK_TYPE });
};
