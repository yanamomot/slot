import { describe, expect, it } from '@jest/globals';

import { buildReport } from '../report';

describe('buildReport', () => {
  it('names where each refused change is and its code, and nothing of the patient', () => {
    const text = buildReport(
      {
        running: false,
        problem: 'failed',
        detail: 'services read refused, 42703',
        problemSince: Date.UTC(2026, 11, 15, 8),
        lastSyncedAt: null,
      },
      { pending: 2, refused: 1 },
      [{ table: 'patients', rowId: '00000000-0000-4000-8000-000000000001', code: '23514' }],
      {
        appVersion: '1.0.0',
        build: '4',
        updateId: null,
        channel: 'preview',
        androidVersion: '16',
        at: Date.UTC(2026, 11, 16, 9),
      },
    );
    expect(text).toBe(
      [
        'Slot sync report',
        'At: 2026-12-16T09:00:00.000Z',
        'App: 1.0.0 (4), Android: 16',
        'Update: embedded, channel: preview',
        'Problem: failed since 2026-12-15T08:00:00.000Z',
        'Detail: services read refused, 42703',
        'Last sync: never',
        'Queued: 2, refused: 1',
        'patients 00000000-0000-4000-8000-000000000001 23514',
      ].join('\n'),
    );
  });
});
