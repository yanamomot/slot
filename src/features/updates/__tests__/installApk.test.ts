import { describe, expect, it, jest } from '@jest/globals';

import { deleteDownloadedApks } from '../installApk';

const mockDeleted: string[] = [];
const mockNames = ['slot-4.apk', 'slot-5.apk', 'font.ttf'];

jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn() }));
jest.mock('expo-file-system', () => {
  class File {
    name: string;
    constructor(mockName: string) {
      this.name = mockName;
    }
    delete() {
      mockDeleted.push(this.name);
    }
  }
  // A folder of the cache with such a name is left alone.
  return {
    File,
    Paths: { cache: { list: () => [...mockNames.map((mockName) => new File(mockName)), { name: 'x.apk' }] } },
  };
});

describe('deleteDownloadedApks', () => {
  it('deletes the APKs left in the cache and nothing else', () => {
    deleteDownloadedApks();
    expect(mockDeleted).toEqual(['slot-4.apk', 'slot-5.apk']);
  });
});
