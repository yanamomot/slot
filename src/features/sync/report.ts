import type { QueuedCount, RefusedChange } from '@/data/store';

import type { SyncStatus } from './runner';

const iso = (ms: number | null) => (ms === null ? 'never' : new Date(ms).toISOString());

/** Where the report comes from, as the phone gives it: the APK, the update over it (null: the code the
 * APK came with) and Android. */
export type ReportSource = {
  appVersion: string | null;
  build: string | null;
  updateId: string | null;
  channel: string | null;
  androidVersion: string | null;
  at: number;
};

/**
 * The text of "Надіслати звіт Яні" (13.7, K2), for Yana to sort a change out: the state of the sync and where
 * each refused change is. It names no patient: rows by id, errors by their code only (docs: code).
 */
export const buildReport = (
  status: SyncStatus,
  queued: QueuedCount,
  refused: readonly RefusedChange[],
  { appVersion, build, updateId, channel, androidVersion, at }: ReportSource,
  log: readonly string[] = [],
): string =>
  [
    'Slot sync report',
    `At: ${iso(at)}`,
    `App: ${appVersion ?? 'unknown'} (${build ?? 'unknown'}), Android: ${androidVersion ?? 'unknown'}`,
    `Update: ${updateId ?? 'embedded'}, channel: ${channel ?? 'none'}`,
    `Problem: ${status.problem ?? 'none'} since ${iso(status.problemSince)}`,
    ...(status.detail === null ? [] : [`Detail: ${status.detail}`]),
    `Last sync: ${iso(status.lastSyncedAt)}`,
    `Queued: ${queued.pending}, refused: ${queued.refused}`,
    ...refused.map(({ table, rowId, code }) => `${table} ${rowId} ${code}`),
    ...(log.length === 0 ? [] : ['Log:', ...log]),
  ].join('\n');

/** The subject of the letter, when the report goes by mail. */
export const REPORT_SUBJECT = 'Slot sync report';
