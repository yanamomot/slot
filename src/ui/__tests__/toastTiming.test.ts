import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';

import { reportError } from '@/features/crashes/reportProblem';

import { toastDurationMs } from '../toastTiming';

jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));

const MINIMUM = 10_000;
const timeout = jest.spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis');

describe('toastDurationMs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('gives the longer time Android asks for', async () => {
    timeout.mockResolvedValue(30_000);
    await expect(toastDurationMs(MINIMUM)).resolves.toBe(30_000);
  });

  it('never goes below the minimum', async () => {
    timeout.mockResolvedValue(3_000);
    await expect(toastDurationMs(MINIMUM)).resolves.toBe(MINIMUM);
  });

  it('keeps the minimum and reports when the setting cannot be read', async () => {
    const error = new Error('no accessibility service');
    timeout.mockRejectedValue(error);
    await expect(toastDurationMs(MINIMUM)).resolves.toBe(MINIMUM);
    expect(reportError).toHaveBeenCalledWith(expect.any(String), error);
  });
});
