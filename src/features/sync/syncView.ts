import { SYNC_STUCK_REPORT_MS } from '@/config';
import { waitingOf } from '@/data/queue';
import type { QueuedCount } from '@/data/store';
import { reportProblem } from '@/features/crashes/reportProblem';
import { addDaysToKey, dayKeyOf, formatAt, formatShortDate, formatTime, MS_PER_MINUTE } from '@/format/date';
import { countChanges } from '@/format/plural';
import { joinWithDots } from '@/format/text';

import type { SyncStatus } from './runner';

/** What the screens say about the cloud (docs: messages, prototype 13.5–13.8, 12.1, 13.12). */
export type SyncState =
  | { kind: 'saved' }
  | { kind: 'offline'; pending: number; stuck: boolean }
  | { kind: 'cloudDown'; stuck: boolean }
  | { kind: 'relogin'; stuck: boolean }
  | { kind: 'failed' };

type Input = { status: SyncStatus; queued: QueuedCount; relogin: boolean; now: number };

/**
 * The state to show. A sign-in that is over and a refused change need a person, so they always show.
 * No internet and a cloud out of reach matter only while changes wait: with nothing queued, everything
 * the phone has is in the cloud.
 */
export const syncStateOf = ({ status, queued, relogin, now }: Input): SyncState => {
  const stuck = status.problemSince !== null && now - status.problemSince >= SYNC_STUCK_REPORT_MS;
  if (relogin || status.problem === 'signedOut') return { kind: 'relogin', stuck };
  if (status.problem === 'failed' || queued.refused > 0) return { kind: 'failed' };
  if (queued.pending === 0 || status.problem === null) return { kind: 'saved' };
  if (status.problem === 'cloudDown') return { kind: 'cloudDown', stuck };
  return { kind: 'offline', pending: queued.pending, stuck };
};

/** Whether the cloud refused a change, taken from the facts and not from the state on screen: a failed
 * restore also marks the status `failed` for its own report, but nothing was refused then, and a refused row waiting under a new sign-in is still refused. The report of it goes once per start, so a
 * wrong trigger would use it up before a real refusal. */
export const cloudRefusedOf = (status: SyncStatus, queued: QueuedCount, restored: boolean): boolean =>
  restored && (queued.refused > 0 || status.problem === 'failed');

/** What waiting does for the changes still to go (`waitingOf`): they go by themselves once the internet
 * is back, or never while the cloud answers them with an error. A change refused earlier is not among
 * them, so it does not make the wait hopeless (the state above still tells of it). */
export type WaitOutlook = { kind: 'refused' } | { kind: 'offline'; waiting: number } | { kind: 'other' };

export const waitOutlookOf = (status: SyncStatus, queued: QueuedCount): WaitOutlook => {
  if (status.problem === 'failed') return { kind: 'refused' };
  if (status.problem === 'offline') return { kind: 'offline', waiting: waitingOf(queued) };
  return { kind: 'other' };
};

/** The messages of a cloud out of reach promise that Yana is told, and the app sends her nothing else:
 * after a day with changes waiting, Sentry hears of it. Counted from the last sync, which the phone
 * remembers over restarts. */
export const reportLongOutage = ({ status, queued, now }: Omit<Input, 'relogin'>) => {
  if (status.problem !== 'cloudDown' || queued.pending === 0 || status.lastSyncedAt === null) return;
  if (now - status.lastSyncedAt >= SYNC_STUCK_REPORT_MS) {
    reportProblem('The cloud has been down for a day', 'changes wait on the phone');
  }
};

/** The line under the day's title (2.1, 13.5–13.8). */
export const headerLineOf = (state: SyncState): string => {
  switch (state.kind) {
    case 'saved':
      return 'Усе збережено';
    case 'offline':
      return joinWithDots('Чекає інтернету', countChanges(state.pending));
    case 'cloudDown':
      return 'Хмара недоступна';
    case 'relogin':
    case 'failed':
      return 'Не зберігається в хмару';
  }
};

/** "щойно", "сьогодні о 14:20", "вчора о 09:05", "12 грудня о 18:40": when the cloud last took everything. */
export const formatLastSynced = (at: number, now: number): string => {
  if (now - at < MS_PER_MINUTE) return 'щойно';
  const time = formatAt(formatTime(new Date(at)));
  const day = dayKeyOf(new Date(at));
  const today = dayKeyOf(new Date(now));
  if (day === today) return `сьогодні ${time}`;
  if (day === addDaysToKey(today, -1)) return `вчора ${time}`;
  return `${formatShortDate(day)} ${time}`;
};
