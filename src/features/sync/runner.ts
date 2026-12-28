import { SYNC_FULL_RELOAD_AFTER_MS } from '@/config';
import type { SyncOutcome } from '@/data/cloud/sync';
import { kindOf } from '@/features/crashes/reportProblem';

/** What keeps the cloud behind the phone, as the screens name it (docs: messages, K2): no internet,
 * the sign-in is over, the cloud refused a change, the cloud is down or paused. */
export type SyncProblem = 'offline' | 'signedOut' | 'failed' | 'cloudDown';

export type SyncStatus = {
  running: boolean;
  problem: SyncProblem | null;
  /** What the cloud refused or sent wrong, for the report; no value of any record. */
  detail: string | null;
  /** When the problem began (ms), for the report after a day of not syncing (K2). */
  problemSince: number | null;
  /** When a sync last went through (ms). */
  lastSyncedAt: number | null;
};

/** Whether the phone was away from the cloud longer than the cloud keeps the traces of deletions, so a
 * sync reads all of it again (docs: data rules). A phone that never synced is restored instead. */
export const needsFullReload = (lastSyncedAt: number | null, now: number): boolean =>
  lastSyncedAt !== null && now - lastSyncedAt > SYNC_FULL_RELOAD_AFTER_MS;

type RunnerOptions = {
  /** Gets when a sync last went through. */
  sync: (lastSyncedAt: number | null) => Promise<SyncOutcome>;
  /** When a sync last went through before this runner, as the phone remembers it. */
  lastSyncedAt: number | null;
  /** When the problem the phone remembers began, so "a day without the cloud" survives a restart. */
  problemSince?: number | null;
  onStatus: (status: SyncStatus) => void;
  /** A sync that threw (a full disk, a bug): it shows as not saved, never as the crash screen. */
  onError: (error: Error) => void;
  afterChangeMs: number;
  retryDelaysMs: readonly number[];
  now: () => number;
};

const problemOf = (outcome: SyncOutcome): SyncProblem | null => {
  switch (outcome.kind) {
    case 'done':
      return outcome.rejected > 0 ? 'failed' : null;
    case 'offline':
      return 'offline';
    case 'signedOut':
      return 'signedOut';
    case 'cloudDown':
      return 'cloudDown';
    case 'invalid':
      return 'failed';
  }
};

/** Only a cloud out of reach is worth trying again by itself; a sign-in or a refusal needs a person. */
const retries = (problem: SyncProblem | null) => problem === 'offline' || problem === 'cloudDown';

/**
 * Runs syncs one at a time (docs: code, sync): a request while one runs makes one more run after it,
 * so a change made during a sync is not left behind. A cloud out of reach is tried again after growing
 * pauses, a limited number of times; any new request runs at once and starts the pauses over.
 */
export const createSyncRunner = ({
  sync,
  lastSyncedAt,
  problemSince = null,
  onStatus,
  onError,
  afterChangeMs,
  retryDelaysMs,
  now,
}: RunnerOptions) => {
  let status: SyncStatus = { running: false, problem: null, detail: null, problemSince, lastSyncedAt };
  let again = false;
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const update = (next: Partial<SyncStatus>) => {
    status = { ...status, ...next };
    onStatus(status);
  };

  const clearTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const later = (ms: number, task: () => void) => {
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      task();
    }, ms);
  };

  const run = async () => {
    clearTimer();
    update({ running: true });
    let outcome: SyncOutcome;
    try {
      outcome = await sync(status.lastSyncedAt);
    } catch (error: unknown) {
      onError(error instanceof Error ? error : new Error('A sync failed', { cause: error }));
      // The records are on the phone and stay usable; only the cloud falls behind. The report names the
      // cause by its code, safe to send: a full disk, a broken row and a bug read apart.
      outcome = { kind: 'invalid', message: `the sync stopped on an error: ${kindOf(error)}` };
    }
    if (stopped) return;
    const problem = problemOf(outcome);
    update({
      running: false,
      problem,
      detail: outcome.kind === 'invalid' ? outcome.message : null,
      problemSince: problem === null ? null : (status.problemSince ?? now()),
      lastSyncedAt: outcome.kind === 'done' ? now() : status.lastSyncedAt,
    });
    if (again) {
      again = false;
      void run();
      return;
    }
    if (!retries(problem)) {
      attempt = 0;
      return;
    }
    const delay = retryDelaysMs[attempt];
    if (delay === undefined) return;
    attempt += 1;
    later(delay, () => void run());
  };

  return {
    /** Syncs now (start, return to the app, network back, a tap). */
    syncNow: () => {
      if (stopped) return;
      attempt = 0;
      if (status.running) again = true;
      else void run();
    },
    /** Syncs shortly after a change, so a burst of changes goes together. */
    afterChange: () => {
      if (stopped) return;
      attempt = 0;
      if (status.running) again = true;
      else later(afterChangeMs, () => void run());
    },
    stop: () => {
      stopped = true;
      clearTimer();
    },
  };
};
