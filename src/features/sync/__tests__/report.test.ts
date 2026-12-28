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

  it('hides phones in the detail and the log, and keeps every digit of a row id', () => {
    // The last part of this id reads as a Ukrainian number (380671234567).
    const rowId = '00000000-0000-4000-8000-380671234567';
    const status = {
      running: false,
      problem: 'failed' as const,
      detail: 'Key (phone)=(0671234567) already exists',
      problemSince: null,
      lastSyncedAt: null,
    };
    const source = { appVersion: null, build: null, updateId: null, channel: null, androidVersion: null, at: 0 };
    const text = buildReport(
      status,
      { pending: 1, refused: 1 },
      [{ table: 'patients', rowId, code: '23505' }],
      source,
      ['2026-12-16T09:00:00.000Z refused +380671234567'],
    );
    expect(text).toContain('Detail: Key (phone)=(***) already exists');
    expect(text).toContain(`patients ${rowId} 23505`);
    expect(text).toContain('2026-12-16T09:00:00.000Z refused ***');
  });

  it('says which part the phone could not read, and still gives the rest', () => {
    const status = { running: false, problem: 'failed' as const, detail: null, problemSince: null, lastSyncedAt: null };
    const source = { appVersion: null, build: null, updateId: null, channel: null, androidVersion: null, at: 0 };
    const lines = buildReport(status, null, null, source).split('\n');
    expect(lines).toContain('Queued: could not be read');
    expect(lines).toContain('Refused changes: could not be read');
    expect(lines).toContain('Problem: failed since never');
  });

  it('ends with the log of the phone, when there is one', () => {
    const status = { running: false, problem: null, detail: null, problemSince: null, lastSyncedAt: null };
    const source = { appVersion: null, build: null, updateId: null, channel: null, androidVersion: null, at: 0 };
    const text = buildReport(status, { pending: 0, refused: 0 }, [], source, ['first', 'second']);
    expect(text.split('\n').slice(-3)).toEqual(['Log:', 'first', 'second']);
  });
});
