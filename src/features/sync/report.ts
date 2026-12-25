import type { QueuedCount, RefusedChange } from '@/data/store';

import type { SyncStatus } from './runner';

const iso = (ms: number | null) => (ms === null ? 'never' : new Date(ms).toISOString());

/** Where the report comes from: the app's version and Android's, as the phone gives them. */
export type ReportSource = { appVersion: string; androidVersion: string; at: number };

/**
 * The text of "Надіслати звіт" (13.7, K2), for Yana to sort a change out: the state of the sync and where
 * each refused change is. It names no patient: rows by id, errors by their code only (docs: code).
 */
export const buildReport = (
  status: SyncStatus,
  queued: QueuedCount,
  refused: readonly RefusedChange[],
  { appVersion, androidVersion, at }: ReportSource,
): string =>
  [
    'Slot sync report',
    `At: ${iso(at)}`,
    `App: ${appVersion}, Android: ${androidVersion}`,
    `Problem: ${status.problem ?? 'none'} since ${iso(status.problemSince)}`,
    `Last sync: ${iso(status.lastSyncedAt)}`,
    `Queued: ${queued.pending}, refused: ${queued.refused}`,
    ...refused.map(({ table, rowId, code }) => `${table} ${rowId} ${code}`),
  ].join('\n');

/** The subject of the letter, when the report goes by mail. */
export const REPORT_SUBJECT = 'Slot sync report';
