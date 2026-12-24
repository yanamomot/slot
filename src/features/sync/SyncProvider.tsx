import NetInfo from '@react-native-community/netinfo';
import Storage from 'expo-sqlite/kv-store';
import { createContext, useContext, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { SYNC_AFTER_CHANGE_MS, SYNC_RETRY_DELAYS_MS } from '@/config';
import { useData, type QueuedCount } from '@/data/store';
import { useAuth } from '@/features/auth/AuthProvider';

import { createSyncRunner, type SyncStatus } from './runner';

type Sync = {
  status: SyncStatus;
  queued: QueuedCount;
  /** Syncs now, unless the sync is off (signed out, or a dev build with it switched off). */
  syncNow: () => void;
  /** Dev only: whether the sync runs by itself. Off by default in a dev build, so the Maestro flows on
   * the emulator never reach the cloud; a manual check switches it on (slot://dev/auto-sync). */
  autoSync: boolean;
  setAutoSync: (on: boolean) => void;
};

const AUTO_SYNC_KEY = 'dev-auto-sync';
const LAST_SYNCED_KEY = 'last-synced-at';

const readLastSynced = (): number | null => {
  const stored = Storage.getItemSync(LAST_SYNCED_KEY);
  return stored === null ? null : Number(stored);
};

const SyncContext = createContext<Sync | null>(null);

/**
 * Keeps the cloud in step with the phone (docs: code, sync): not in the background, which Samsung stops,
 * but after every change, on start, on coming back to the app and when the network comes back.
 */
export const SyncProvider = ({ children }: { children: ReactNode }) => {
  const { syncWithCloud, savedCount, countQueued } = useData();
  const { state } = useAuth();
  const [autoSync, setAutoSyncState] = useState(() => !__DEV__ || Storage.getItemSync(AUTO_SYNC_KEY) === 'on');
  const on = state.kind === 'signedIn' && !state.welcome && autoSync;
  const [status, setStatus] = useState<SyncStatus>(() => ({
    running: false,
    problem: null,
    problemSince: null,
    lastSyncedAt: readLastSynced(),
  }));
  const [queued, setQueued] = useState<QueuedCount>({ pending: 0, refused: 0 });
  const [bug, setBug] = useState<Error | null>(null);
  if (bug) throw bug;

  const sync = useEffectEvent(syncWithCloud);
  const refreshQueued = useEffectEvent(() => {
    countQueued().then(setQueued, (error: unknown) =>
      setBug(error instanceof Error ? error : new Error('Could not count the queue', { cause: error })),
    );
  });
  const runner = useRef<ReturnType<typeof createSyncRunner> | null>(null);

  useEffect(() => {
    if (!on) return undefined;
    const created = createSyncRunner({
      sync: () => sync(),
      onStatus: (next) => {
        setStatus(next);
        if (next.running) return;
        refreshQueued();
        if (next.lastSyncedAt !== null) Storage.setItemSync(LAST_SYNCED_KEY, String(next.lastSyncedAt));
      },
      onError: setBug,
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

  // Every change the database took: the queue grew, and the cloud should get it soon.
  const firstCount = useRef(savedCount);
  useEffect(() => {
    if (savedCount === firstCount.current) return;
    refreshQueued();
    runner.current?.afterChange();
  }, [savedCount]);

  const value: Sync = {
    status,
    queued,
    syncNow: () => runner.current?.syncNow(),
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
