import { describe, expect, it, jest } from '@jest/globals';

import { kindOf } from '@/features/crashes/reportProblem';

import { AppError } from '../appError';

jest.mock('@sentry/react-native', () => ({}));
jest.mock('expo-sqlite/kv-store', () => ({}));

describe('AppError', () => {
  it('is logged by its code, never by its message', () => {
    const error = new AppError('bad-local-row', 'Bad phone_e164 +380501234567 in patients p1');
    expect(kindOf(error)).toBe('bad-local-row');
    expect(kindOf(new Error('anything'))).toBe('Error');
    expect(kindOf('text')).toBe('unknown');
  });
});
