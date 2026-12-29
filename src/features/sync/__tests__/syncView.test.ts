import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { SYNC_STUCK_REPORT_MS } from '@/config';
import { reportProblem } from '@/features/crashes/reportProblem';

import type { SyncStatus } from '../runner';
import {
  cloudRefusedOf,
  formatLastSynced,
  headerLineOf,
  reportLongOutage,
  syncStateOf,
  waitOutlookOf,
} from '../syncView';

jest.mock('@/features/crashes/reportProblem', () => ({ reportProblem: jest.fn() }));

const NOW = Date.parse('2026-12-15T12:00:00+02:00');
const status = (problem: SyncStatus['problem'], problemSince: number | null = null): SyncStatus => ({
  running: false,
  problem,
  detail: null,
  problemSince,
  lastSyncedAt: null,
});
const queued = (pending: number, refused = 0) => ({ pending, refused });

describe('syncStateOf', () => {
  it('is saved when nothing waits, whatever the network', () => {
    expect(syncStateOf({ status: status('offline', NOW), queued: queued(0), relogin: false, now: NOW })).toEqual({
      kind: 'saved',
    });
    expect(syncStateOf({ status: status(null), queued: queued(2), relogin: false, now: NOW })).toEqual({
      kind: 'saved',
    });
  });

  it('counts the changes waiting for the internet, and marks them stuck after a day', () => {
    expect(syncStateOf({ status: status('offline', NOW), queued: queued(3), relogin: false, now: NOW })).toEqual({
      kind: 'offline',
      pending: 3,
      stuck: false,
    });
    const dayAgo = NOW - SYNC_STUCK_REPORT_MS;
    expect(syncStateOf({ status: status('cloudDown', dayAgo), queued: queued(1), relogin: false, now: NOW })).toEqual({
      kind: 'cloudDown',
      stuck: true,
    });
  });

  it('marks a new sign-in stuck once it has been needed for a day', () => {
    const dayAgo = NOW - SYNC_STUCK_REPORT_MS;
    expect(syncStateOf({ status: status(null, dayAgo), queued: queued(0), relogin: true, now: NOW })).toEqual({
      kind: 'relogin',
      stuck: true,
    });
  });

  it('asks for a person when the sign-in is over or the cloud refused a change', () => {
    expect(syncStateOf({ status: status(null), queued: queued(0), relogin: true, now: NOW }).kind).toBe('relogin');
    expect(syncStateOf({ status: status('signedOut'), queued: queued(0), relogin: false, now: NOW }).kind).toBe(
      'relogin',
    );
    expect(syncStateOf({ status: status(null), queued: queued(1, 1), relogin: false, now: NOW }).kind).toBe('failed');
  });
});

describe('waitOutlookOf', () => {
  it('waits for the internet when a change was refused earlier: the new ones still go', () => {
    const refusedBefore = queued(3, 1);
    expect(syncStateOf({ status: status('offline', NOW), queued: refusedBefore, relogin: false, now: NOW }).kind).toBe(
      'failed',
    );
    expect(waitOutlookOf(status('offline', NOW), refusedBefore)).toEqual({ kind: 'offline', waiting: 2 });
  });

  it('gives up on waiting only while the cloud refuses the changes now', () => {
    expect(waitOutlookOf(status('failed', NOW), queued(2))).toEqual({ kind: 'refused' });
    expect(waitOutlookOf(status('cloudDown', NOW), queued(2, 1))).toEqual({ kind: 'other' });
    expect(waitOutlookOf(status(null), queued(2, 1))).toEqual({ kind: 'other' });
  });
});

describe('headerLineOf', () => {
  it('says the words of the prototype', () => {
    expect(headerLineOf({ kind: 'saved' })).toBe('Усе збережено');
    expect(headerLineOf({ kind: 'offline', pending: 3, stuck: false })).toBe('Чекає інтернету\u00A0· 3\u00A0зміни');
    expect(headerLineOf({ kind: 'offline', pending: 1, stuck: false })).toBe('Чекає інтернету\u00A0· 1\u00A0зміна');
    expect(headerLineOf({ kind: 'cloudDown', stuck: false })).toBe('Хмара недоступна');
    expect(headerLineOf({ kind: 'relogin', stuck: false })).toBe('Не зберігається в хмару');
  });
});

describe('formatLastSynced', () => {
  it('says how long ago the cloud took everything', () => {
    expect(formatLastSynced(NOW - 30_000, NOW)).toBe('щойно');
    expect(formatLastSynced(Date.parse('2026-12-15T11:05:00+02:00'), NOW)).toBe('сьогодні об\u00A011:05');
    expect(formatLastSynced(Date.parse('2026-12-14T09:30:00+02:00'), NOW)).toBe('вчора о\u00A009:30');
    expect(formatLastSynced(Date.parse('2026-12-12T18:40:00+02:00'), NOW)).toBe('Сб, 12\u00A0грудня о\u00A018:40');
  });
});

describe('cloudRefusedOf', () => {
  it('is not a refusal when the restore failed: that one sends only its own report', () => {
    expect(cloudRefusedOf(status('failed'), queued(0), false)).toBe(false);
  });

  it('is a refusal when the cloud refused a change after the restore, under a new sign-in too', () => {
    expect(cloudRefusedOf(status('failed'), queued(1), true)).toBe(true);
    expect(cloudRefusedOf(status('signedOut'), queued(1, 1), true)).toBe(true);
  });

  it('is no refusal when nothing was refused', () => {
    expect(cloudRefusedOf(status('offline'), queued(2), true)).toBe(false);
  });
});

describe('reportLongOutage', () => {
  const since = (lastSyncedAt: number | null): SyncStatus => ({ ...status('cloudDown', NOW), lastSyncedAt });
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('tells Sentry once the cloud has taken nothing for a day while changes wait', () => {
    reportLongOutage({ status: since(NOW - SYNC_STUCK_REPORT_MS), queued: queued(1), now: NOW });
    expect(reportProblem).toHaveBeenCalledTimes(1);
  });

  it('stays quiet within the day, with nothing waiting, or with no internet', () => {
    reportLongOutage({ status: since(NOW - SYNC_STUCK_REPORT_MS + 1), queued: queued(1), now: NOW });
    reportLongOutage({ status: since(NOW - SYNC_STUCK_REPORT_MS), queued: queued(0), now: NOW });
    reportLongOutage({ status: { ...since(0), problem: 'offline' }, queued: queued(1), now: NOW });
    expect(reportProblem).not.toHaveBeenCalled();
  });
});
