import { RestoreScreen } from '@/features/sync/RestoreScreen';
import { useSync } from '@/features/sync/SyncProvider';

// The root layout shows this screen instead of the app until the cloud's records are in, so nothing can
// be booked on a phone that does not know the day yet (13.4, 13.11).
const Restore = () => {
  const { restore, retryRestore, sendReport } = useSync();
  // The gate opens the app the moment the restore ends; until then there is always a state.
  if (restore === null) return null;
  return <RestoreScreen restore={restore} onRetry={retryRestore} onReport={sendReport} />;
};

export default Restore;
