import { Redirect, useLocalSearchParams } from 'expo-router';

import { RestoreScreen } from '@/features/sync/RestoreScreen';
import type { RestoreState } from '@/features/sync/SyncProvider';

// Dev only: the restore screens, which a real restore shows for a moment, to look at in both themes.
// slot://dev/restore shows 13.4 with the prototype's numbers, ?state=failed shows 13.11.
const SAMPLE_RUNNING: RestoreState = { kind: 'running', progress: { loaded: 1240, total: 3100 } };
const SAMPLE_FAILED: RestoreState = { kind: 'failed', cause: 'offline' };

const RestorePreview = () => {
  const { state } = useLocalSearchParams<{ state?: string }>();
  return (
    <RestoreScreen
      restore={state === 'failed' ? SAMPLE_FAILED : SAMPLE_RUNNING}
      onRetry={() => undefined}
      onReport={() => undefined}
    />
  );
};

const RestorePreviewRoute = () => (__DEV__ ? <RestorePreview /> : <Redirect href="/" />);

export default RestorePreviewRoute;
