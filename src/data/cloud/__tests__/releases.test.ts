import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { reportError } from '@/features/crashes/reportProblem';

import { latestRelease } from '../releases';
import { networkFetch } from '../supabase';

jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));
jest.mock('../supabase', () => ({
  networkFetch: jest.fn(),
  supabase: {
    storage: { from: () => ({ createSignedUrl: async () => ({ data: { signedUrl: 'https://link' }, error: null }) }) },
  },
}));

const answers = (body: string) => jest.mocked(networkFetch).mockResolvedValue(new Response(body));

describe('latestRelease', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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

  it('does not report no internet', async () => {
    jest.mocked(networkFetch).mockRejectedValue(new TypeError('Network request failed'));
    await expect(latestRelease()).rejects.toThrow('Network request failed');
    expect(reportError).not.toHaveBeenCalled();
  });
});
