import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { NETWORK_TIMEOUT_MS } from '@/config';

import { deleteDownloadedApks, downloadApk } from '../installApk';

type Options = {
  signal: AbortSignal;
  onProgress: (progress: { bytesWritten: number; totalBytes: number }) => void;
};

const mockDeleted: string[] = [];
const mockNames = ['slot-4.apk', 'slot-5.apk', 'font.ttf'];
/** The download under way: its options, and how to finish it. */
const mockDownload: { options: Options | null; finish: (() => void) | null } = { options: null, finish: null };

jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn() }));
jest.mock('expo-file-system', () => {
  class File {
    name: string;
    exists = true;
    constructor(...parts: (string | { name: string })[]) {
      const last = parts.at(-1);
      this.name = typeof last === 'string' ? last : (last?.name ?? '');
    }
    delete() {
      mockDeleted.push(this.name);
    }
    static downloadFileAsync(_url: string, target: File, options: Options) {
      mockDownload.options = options;
      return new Promise<File>((resolve, reject) => {
        mockDownload.finish = () => resolve(target);
        options.signal.addEventListener('abort', () =>
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
        );
      });
    }
  }
  // A folder of the cache with such a name is left alone.
  return {
    File,
    Paths: {
      cache: { name: 'cache', list: () => [...mockNames.map((mockName) => new File(mockName)), { name: 'x.apk' }] },
    },
  };
});

describe('deleteDownloadedApks', () => {
  beforeEach(() => {
    mockDeleted.length = 0;
  });

  it('deletes the APKs left in the cache and nothing else', () => {
    deleteDownloadedApks();
    expect(mockDeleted).toEqual(['slot-4.apk', 'slot-5.apk']);
  });
});

describe('downloadApk', () => {
  const onProgress = jest.fn();
  let cancel: AbortController;

  beforeEach(() => {
    jest.useFakeTimers();
    mockDeleted.length = 0;
    cancel = new AbortController();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const start = () => downloadApk('https://example.test/slot-6.apk', 'slot-6.apk', onProgress, cancel.signal);

  it('gives the file once the download ends, with its progress on the way', async () => {
    const download = start();
    mockDownload.options?.onProgress({ bytesWritten: 10, totalBytes: 100 });
    mockDownload.finish?.();
    await expect(download).resolves.toMatchObject({ name: 'slot-6.apk' });
    expect(onProgress).toHaveBeenCalledWith({ done: 10, total: 100 });
    expect(mockDeleted).toEqual([]);
  });

  it('waits while bytes come, and gives up after a stall, deleting the part downloaded', async () => {
    const download = start();
    jest.advanceTimersByTime(NETWORK_TIMEOUT_MS - 1);
    mockDownload.options?.onProgress({ bytesWritten: 40, totalBytes: 100 });
    jest.advanceTimersByTime(NETWORK_TIMEOUT_MS - 1);
    expect(mockDownload.options?.signal.aborted).toBe(false);
    jest.advanceTimersByTime(1);
    await expect(download).rejects.toMatchObject({ name: 'AbortError' });
    expect(mockDeleted).toEqual(['slot-6.apk']);
  });

  it('stops when she taps "Пізніше"', async () => {
    const download = start();
    cancel.abort();
    await expect(download).rejects.toMatchObject({ name: 'AbortError' });
    expect(mockDeleted).toEqual(['slot-6.apk']);
  });

  it('does not start when "Пізніше" came before it', async () => {
    mockDownload.options = null;
    cancel.abort();
    await expect(start()).rejects.toMatchObject({ name: 'AbortError' });
    expect(mockDownload.options).toBeNull();
  });
});
