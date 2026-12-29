import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { renderHook, waitFor } from '@testing-library/react-native';

import type { LocalDb } from '../local';
import { useRetention } from '../useRetention';

let mockDue = true;
let mockDeleted: number | null = 0;
const mockApplied = jest.fn<() => void>();

jest.mock('../retention', () => ({
  lastCleanup: async () => null,
  cleanupDue: () => mockDue,
  applyRetention: async () => {
    mockApplied();
    return mockDeleted;
  },
}));
jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));

// The hook hands the database only to the mocked cleanup, which never reads it.
const db = {} as LocalDb;

describe('useRetention', () => {
  beforeEach(() => {
    mockDue = true;
    mockDeleted = 0;
    mockApplied.mockClear();
  });

  it('reads the records again when the cleanup took some', async () => {
    mockDeleted = 3;
    const reload = jest.fn(async () => {});
    await renderHook(() => useRetention(db, reload));
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  });

  it('does not read them again when the cleanup took none or failed', async () => {
    for (const deleted of [0, null]) {
      mockDeleted = deleted;
      mockApplied.mockClear();
      const reload = jest.fn(async () => {});
      await renderHook(() => useRetention(db, reload));
      await waitFor(() => expect(mockApplied).toHaveBeenCalledTimes(1));
      expect(reload).not.toHaveBeenCalled();
    }
  });

  it('cleans nothing when the last cleanup was recent', async () => {
    mockDue = false;
    const reload = jest.fn(async () => {});
    await renderHook(() => useRetention(db, reload));
    await waitFor(() => expect(reload).not.toHaveBeenCalled());
    expect(mockApplied).not.toHaveBeenCalled();
  });
});
