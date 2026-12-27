import { File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';

// Getting a new APK onto the phone outside Google Play: download it into the app's cache, then hand it to
// Android's installer, which asks her to confirm (and, the first time, to allow installs from this app).

const APK_TYPE = 'application/vnd.android.package-archive';
// Intent.FLAG_GRANT_READ_URI_PERMISSION: lets the installer read the file through its content link.
const GRANT_READ = 1;

export type DownloadProgress = { done: number; total: number };

export const downloadApk = (url: string, name: string, onProgress: (progress: DownloadProgress) => void) =>
  File.downloadFileAsync(url, new File(Paths.cache, name), {
    idempotent: true,
    onProgress: ({ bytesWritten, totalBytes }) => onProgress({ done: bytesWritten, total: totalBytes }),
  });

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
