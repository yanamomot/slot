import type { QueuedCount, RefusedChange } from '@/data/store';
import { hidePrivate } from '@/features/crashes/scrub';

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
 * The report Yana gets by itself (13.7, K2, `sendSyncReport`), for her to sort a change out: the state of the sync and where
 * each refused change is. It names no patient: rows by id, errors by their code only (docs: code). Phones
 * and link tokens are hidden in the free text (the detail, the log) only: a row id is a UUID whose digits
 * can look like a phone, and the report needs it whole. `null` is a count or a list the phone could not read.
 */
export const buildReport = (
  status: SyncStatus,
  queued: QueuedCount | null,
  refused: readonly RefusedChange[] | null,
  { appVersion, build, updateId, channel, androidVersion, at }: ReportSource,
  log: readonly string[] = [],
): string =>
  [
    'Slot sync report',
    `At: ${iso(at)}`,
    `App: ${appVersion ?? 'unknown'} (${build ?? 'unknown'}), Android: ${androidVersion ?? 'unknown'}`,
    `Update: ${updateId ?? 'embedded'}, channel: ${channel ?? 'none'}`,
    `Problem: ${status.problem ?? 'none'} since ${iso(status.problemSince)}`,
    ...(status.detail === null ? [] : [`Detail: ${hidePrivate(status.detail)}`]),
    `Last sync: ${iso(status.lastSyncedAt)}`,
    queued === null ? 'Queued: could not be read' : `Queued: ${queued.pending}, refused: ${queued.refused}`,
    ...(refused === null
      ? ['Refused changes: could not be read']
      : refused.map(({ table, rowId, code }) => `${table} ${rowId} ${code}`)),
    ...(log.length === 0 ? [] : ['Log:', ...log.map(hidePrivate)]),
  ].join('\n');
