import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { StorageApiError } from '@supabase/supabase-js';

import { reportError } from '@/features/crashes/reportProblem';

import { apkLink, latestRelease } from '../releases';
import { networkFetch, supabase } from '../supabase';

jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));
jest.mock('../supabase', () => {
  const bucket = { createSignedUrl: jest.fn() };
  return { networkFetch: jest.fn(), supabase: { storage: { from: () => bucket } } };
});

const createSignedUrl = jest.mocked(supabase.storage.from('releases').createSignedUrl);
const signs = () =>
  createSignedUrl.mockImplementation(async (path) => ({ data: { signedUrl: `https://link/${path}` }, error: null }));
const refuses = (error: StorageApiError) => createSignedUrl.mockResolvedValue({ data: null, error });

// Storage's answers for a file that is not there: by the HTTP status, by the service's code, and the older
// form, a 400 whose body alone says "404".
const MISSING: [string, StorageApiError][] = [
  ['status 404', new StorageApiError('Not found', 404, '404')],
  ['code NoSuchKey', new StorageApiError('The key does not exist', 400, '404', 'storage', 'NoSuchKey')],
  ['message of a 400', new StorageApiError('Object not found', 400, '404')],
];
const SERVER_ERROR = new StorageApiError('Internal Server Error', 500, '500', 'storage', 'InternalError');

const answers = (body: string) => jest.mocked(networkFetch).mockResolvedValue(new Response(body));

describe('latestRelease', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signs();
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reads the published release', async () => {
    answers('{"versionCode": 5, "apk": "slot-5.apk"}');
    await expect(latestRelease()).resolves.toEqual({ versionCode: 5, apk: 'slot-5.apk' });
    expect(reportError).not.toHaveBeenCalled();
  });

  it.each([['not json'], ['{"versionCode": "5"}']])('reports a broken version.json: %s', async (body) => {
    answers(body);
    await expect(latestRelease()).rejects.toThrow();
    expect(reportError).toHaveBeenCalledWith('version.json is broken', expect.anything());
  });

  it.each(MISSING)('has no release when the manifest is missing (%s)', async (_case, error) => {
    refuses(error);
    await expect(latestRelease()).resolves.toBeNull();
    expect(networkFetch).not.toHaveBeenCalled();
  });

  it('passes on another error of the storage, not as "no release"', async () => {
    refuses(SERVER_ERROR);
    await expect(latestRelease()).rejects.toBe(SERVER_ERROR);
  });

  it('fails on a refused download of the manifest, without calling the release broken', async () => {
    jest
      .mocked(networkFetch)
      .mockResolvedValue(new Response('{"versionCode": 5, "apk": "slot-5.apk"}', { status: 403 }));
    await expect(latestRelease()).rejects.toThrow('version.json answered 403');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('does not report no internet', async () => {
    jest.mocked(networkFetch).mockRejectedValue(new TypeError('Network request failed'));
    await expect(latestRelease()).rejects.toThrow('Network request failed');
    expect(reportError).not.toHaveBeenCalled();
  });
});

describe('apkLink', () => {
  const release = { versionCode: 5, apk: 'slot-5.apk' };
  beforeEach(() => {
    jest.clearAllMocks();
    signs();
  });

  it("links to the release's own file", async () => {
    await expect(apkLink(release)).resolves.toBe('https://link/slot-5.apk');
  });

  it('names the file version.json promises and the bucket lacks', async () => {
    refuses(new StorageApiError('Object not found', 400, '404'));
    await expect(apkLink(release)).rejects.toThrow('slot-5.apk named in version.json is not in the bucket');
  });

  it('passes on another error of the storage', async () => {
    refuses(SERVER_ERROR);
    await expect(apkLink(release)).rejects.toBe(SERVER_ERROR);
  });
});
