import NetInfo from '@react-native-community/netinfo';
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import Storage from 'expo-sqlite/kv-store';
import * as Updates from 'expo-updates';
import { createContext, useContext, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { FULL_RELOAD_SCREEN_AFTER_MS, SYNC_AFTER_CHANGE_MS, SYNC_RETRY_DELAYS_MS } from '@/config';
import type { RestoreProgress } from '@/data/cloud/restore';
import { useData, type QueuedCount } from '@/data/store';
import { useAuth } from '@/features/auth/AuthProvider';
import { readErrorLog } from '@/features/crashes/errorLog';
import { reportError } from '@/features/crashes/reportProblem';

import { delayedProgress } from './delayedProgress';
import { buildReport } from './report';
import { createSyncRunner, needsFullReload, type SyncStatus } from './runner';
import { sendSyncReport, type ReportTrigger } from './sendReport';
import { cloudRefusedOf, reportLongOutage, syncStateOf, type SyncState } from './syncView';

/** Why a restore broke off: what the screen can tell her to do. */
export type RestoreFailure = 'offline' | 'cloudDown' | 'other';

/** A restore of the records on an empty phone (13.4), or its failure (13.11); `progress` is null until
 * the cloud has counted its rows. */
export type RestoreState =
  { kind: 'running'; progress: RestoreProgress | null } | { kind: 'failed'; cause: RestoreFailure };

const RESTORE_STARTING: RestoreState = { kind: 'running', progress: null };

type Sync = {
  status: SyncStatus;
  queued: QueuedCount;
  /** What the screens say about the cloud (13.5–13.8, 12.1). */
  state: SyncState;
  /** Syncs now, unless the sync is off (signed out, or a dev build with it switched off). */
  syncNow: () => void;
  /** Sends Yana the report of the sync (`sendSyncReport`) for what just went wrong, once per start of the
   * app; the screen only says she will get it. The provider sends its own: refused, stuck, restore-failed. */
  report: (trigger: ReportTrigger) => void;
  /** After a sign-out the records left the phone, and so does the time of the last sync. */
  forget: () => void;
  /** Dev only: whether the sync runs by itself. Off by default in a dev build, so the Maestro flows on
   * the emulator never reach the cloud; a manual check switches it on (slot://dev/auto-sync). */
  autoSync: boolean;
  setAutoSync: (on: boolean) => void;
  /** The restore while the phone holds no records yet; null once it does. */
  restore: RestoreState | null;
  /** "Спробувати ще раз" after a failed restore. */
  retryRestore: () => void;
  /** A full reload that holds the phone for long (13.4 over the screen it is on); null otherwise. */
  reload: RestoreProgress | null;
};

const AUTO_SYNC_KEY = 'dev-auto-sync';
const LAST_SYNCED_KEY = 'last-synced-at';

const PROBLEM_SINCE_KEY = 'sync-problem-since';

/** A moment the phone remembers (ms); null when there is none or it cannot be read. */
const readTime = (key: string): number | null => {
  const stored = Storage.getItemSync(key);
  return stored === null || !Number.isFinite(Number(stored)) ? null : Number(stored);
};

/** Remembers a moment across restarts. A full disk only loses the note, so it must not stop the sync. */
const writeTime = (key: string, at: number | null) => {
  try {
    if (at === null) Storage.removeItemSync(key);
    else Storage.setItemSync(key, String(at));
  } catch (error) {
    reportError('Could not remember the state of the sync', error);
  }
};

/** A read for the report; one that fails is reported and gives null, so the report still goes and says
 * what it could not read. */
const readForReport = <T,>(read: () => Promise<T>, what: string): Promise<T | null> =>
  read().catch((error: unknown) => {
    reportError(`Could not read ${what} for the sync report`, error);
    return null;
  });

const SyncContext = createContext<Sync | null>(null);

/**
 * Keeps the cloud in step with the phone (docs: code, sync): not in the background, which Samsung stops,
 * but after every change, on start, on coming back to the app and when the network comes back.
 */
export const SyncProvider = ({ children }: { children: ReactNode }) => {
  const { syncWithCloud, savedCount, countQueued, refusedChanges, restored, restoreFromCloud } = useData();
  const { state: auth, signOut } = useAuth();
  const [autoSync, setAutoSyncState] = useState(() => !__DEV__ || Storage.getItemSync(AUTO_SYNC_KEY) === 'on');
  const relogin = auth.kind === 'signedIn' && auth.relogin;
  // Not while the cloud waits for a new sign-in: every request would only be turned back. Not before
  // the restore either: it brings the records, and the sync goes on from them.
  const on = auth.kind === 'signedIn' && !auth.welcome && !relogin && restored && autoSync;
  const needsRestore = auth.kind === 'signedIn' && !restored;
  const [restore, setRestore] = useState<RestoreState>(RESTORE_STARTING);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [status, setStatus] = useState<SyncStatus>(() => ({
    running: false,
    problem: null,
    detail: null,
    problemSince: readTime(PROBLEM_SINCE_KEY),
    lastSyncedAt: readTime(LAST_SYNCED_KEY),
  }));
  const [queued, setQueued] = useState<QueuedCount>({ pending: 0, refused: 0 });
  // When the status last changed: the clock "a day without the cloud" is measured on (K2). Each try,
  // a return to the app and the network coming back change the status, so it never lags far behind.
  const [checkedAt, setCheckedAt] = useState(() => Date.now());

  const [reload, setReload] = useState<RestoreProgress | null>(null);
  const sync = useEffectEvent(async (lastSyncedAt: number | null) => {
    if (!needsFullReload(lastSyncedAt, Date.now())) return syncWithCloud();
    // In the background, the old records on screen; 13.4 only when the writing holds the phone long.
    const progress = delayedProgress(FULL_RELOAD_SCREEN_AFTER_MS, setReload);
    return syncWithCloud({ full: true, onApplied: progress.update }).finally(progress.done);
  });
  const refreshQueued = useEffectEvent(() => {
    countQueued().then(setQueued, (error: unknown) => reportError('Could not count the queue', error));
  });
  const runner = useRef<ReturnType<typeof createSyncRunner> | null>(null);

  useEffect(() => {
    if (!on) return undefined;
    const created = createSyncRunner({
      sync: (lastSyncedAt) => sync(lastSyncedAt),
      lastSyncedAt: readTime(LAST_SYNCED_KEY),
      problemSince: readTime(PROBLEM_SINCE_KEY),
      onStatus: (next) => {
        setStatus(next);
        setCheckedAt(Date.now());
        if (next.running) return;
        refreshQueued();
        writeTime(PROBLEM_SINCE_KEY, next.problemSince);
        if (next.lastSyncedAt !== null) writeTime(LAST_SYNCED_KEY, next.lastSyncedAt);
      },
      onError: (error) => reportError('A sync stopped on an error', error),
      afterChangeMs: SYNC_AFTER_CHANGE_MS,
      retryDelaysMs: SYNC_RETRY_DELAYS_MS,
      now: Date.now,
    });
    runner.current = created;
    created.syncNow();

    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') created.syncNow();
    });
    // The first answer is the network as it is now: only a change from no internet to internet syncs.
    let reachable: boolean | null = null;
    const unsubscribeNet = NetInfo.addEventListener(({ isConnected, isInternetReachable }) => {
      const now = isConnected === true && isInternetReachable !== false;
      if (reachable === false && now) created.syncNow();
      reachable = now;
    });
    return () => {
      created.stop();
      runner.current = null;
      appState.remove();
      unsubscribeNet();
    };
  }, [on]);

  useEffect(() => refreshQueued(), []);
  useEffect(() => reportLongOutage({ status, queued, now: checkedAt }), [status, queued, checkedAt]);

  // The sync is off while a new sign-in is needed, so the wait for it is noted here: after a restart a day
  // later the report goes to Yana (K2).
  useEffect(() => {
    if (relogin && readTime(PROBLEM_SINCE_KEY) === null) writeTime(PROBLEM_SINCE_KEY, Date.now());
  }, [relogin]);

  // An empty phone takes the records from the cloud, from the sign-in on, so it may be done before the
  // permissions (1.2) are. Without a session it cannot: with no records on the phone there is nothing to
  // keep signed in for, so it goes to the sign-in screen (13.6 is for a phone with records).
  const failRestore = (cause: RestoreFailure, detail: string) => {
    setStatus((current) => ({ ...current, problem: 'failed', detail }));
    setRestore({ kind: 'failed', cause });
  };
  const runRestore = useEffectEvent((isCancelled: () => boolean) => {
    if (relogin) {
      void signOut();
      return;
    }
    restoreFromCloud((progress) => {
      if (!isCancelled()) setRestore({ kind: 'running', progress });
    }).then(
      (result) => {
        if (isCancelled()) return;
        if (result.kind !== 'done') {
          console.warn('Could not restore the records from the cloud', result.kind);
          failRestore(
            result.kind === 'offline' || result.kind === 'cloudDown' ? result.kind : 'other',
            result.kind === 'invalid' ? result.message : `restore: ${result.kind}`,
          );
          return;
        }
        const now = Date.now();
        writeTime(LAST_SYNCED_KEY, now);
        setStatus((current) => ({ ...current, problem: null, detail: null, lastSyncedAt: now }));
        setRestore(RESTORE_STARTING);
      },
      (error: unknown) => {
        if (isCancelled()) return;
        reportError('The restore stopped on an error', error);
        failRestore('other', 'the restore stopped on an error');
      },
    );
  });
  useEffect(() => {
    if (!needsRestore) return undefined;
    let cancelled = false;
    runRestore(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [needsRestore, relogin, restoreAttempt]);

  // A sign-in after the cloud turned the sync back (401) renews the session: sync again at once.
  const renewed = useEffectEvent(() => {
    if (status.problem === 'signedOut') runner.current?.syncNow();
  });
  useEffect(() => renewed(), [auth]);

  // Every change the database took: the queue grew, and the cloud should get it soon.
  const firstCount = useRef(savedCount);
  useEffect(() => {
    if (savedCount === firstCount.current) return;
    refreshQueued();
    runner.current?.afterChange();
  }, [savedCount]);

  const report = (trigger: ReportTrigger) =>
    sendSyncReport(trigger, async () => {
      const source = {
        appVersion: Application.nativeApplicationVersion,
        build: Application.nativeBuildVersion,
        updateId: Updates.isEmbeddedLaunch ? null : Updates.updateId,
        channel: Updates.channel,
        androidVersion: Device.osVersion,
        at: Date.now(),
      };
      // Counted now, not taken from `queued`: a sync that just ended has not counted its queue yet.
      const [counted, refused] = await Promise.all([
        readForReport(countQueued, 'the queue'),
        readForReport(refusedChanges, 'the refused changes'),
      ]);
      return buildReport(status, counted, refused, source, readErrorLog());
    });

  // A refusal, a day stuck and a failed restore each send their report by themselves as they begin; the
  // screen only says that Yana will get it.
  const state = syncStateOf({ status, queued, relogin, now: checkedAt });
  const cloudRefused = cloudRefusedOf(status, queued, restored);
  const stuckShown = state.kind !== 'saved' && state.kind !== 'failed' && state.stuck;
  const restoreFailed = !restored && restore.kind === 'failed';
  const reportNow = useEffectEvent(report);
  useEffect(() => {
    if (cloudRefused) reportNow('refused');
  }, [cloudRefused]);
  useEffect(() => {
    if (stuckShown) reportNow('stuck');
  }, [stuckShown]);
  useEffect(() => {
    if (restoreFailed) reportNow('restore-failed');
  }, [restoreFailed]);

  const value: Sync = {
    status,
    queued,
    state,
    syncNow: () => runner.current?.syncNow(),
    report,
    forget: () => {
      writeTime(LAST_SYNCED_KEY, null);
      writeTime(PROBLEM_SINCE_KEY, null);
      setStatus({ running: false, problem: null, detail: null, problemSince: null, lastSyncedAt: null });
      setQueued({ pending: 0, refused: 0 });
    },
    restore: restored ? null : restore,
    reload,
    retryRestore: () => {
      // The failure of the last try goes with it: once the retry has the records, a `failed` left over
      // would read as a refusal of the cloud.
      setStatus((current) => ({ ...current, problem: null, detail: null }));
      setRestore(RESTORE_STARTING);
      setRestoreAttempt((count) => count + 1);
    },
    autoSync,
    setAutoSync: (next) => {
      Storage.setItemSync(AUTO_SYNC_KEY, next ? 'on' : 'off');
      setAutoSyncState(next);
    },
  };
  return <SyncContext value={value}>{children}</SyncContext>;
};

export const useSync = (): Sync => {
  const value = useContext(SyncContext);
  if (!value) throw new Error('useSync must be used inside SyncProvider');
  return value;
};
