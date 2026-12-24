import { describe, expect, it } from '@jest/globals';

import { buildReport } from '../report';

describe('buildReport', () => {
  it('names where each refused change is and its code, and nothing of the patient', () => {
    const text = buildReport(
      { running: false, problem: 'failed', problemSince: Date.UTC(2026, 11, 15, 8), lastSyncedAt: null },
      { pending: 2, refused: 1 },
      [{ table: 'patients', rowId: '00000000-0000-4000-8000-000000000001', code: '23514' }],
    );
    expect(text).toBe(
      [
        'Slot sync report',
        'Problem: failed since 2026-12-15T08:00:00.000Z',
        'Last sync: never',
        'Queued: 2, refused: 1',
        'patients 00000000-0000-4000-8000-000000000001 23514',
      ].join('\n'),
    );
  });
});
