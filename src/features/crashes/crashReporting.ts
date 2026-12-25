import * as Sentry from '@sentry/react-native';
import * as Updates from 'expo-updates';

import { keepBreadcrumb, scrubEvent } from './scrub';

// EAS builds get it from their EAS environment, and app.config.ts refuses an EAS build without it.
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

/**
 * Crash and error reports to Sentry, from preview and production builds only (decision 10-updates 16).
 * Errors and native crashes go, nothing that shows what was on the screen: no replay, screenshots, view
 * hierarchy, logs, tracing or taps, no personal data, and phones are hidden in every text.
 */
export const startCrashReporting = () => {
  if (__DEV__) return;
  if (DSN === undefined) {
    // Only a local release build lacks it; an EAS build never gets this far without it.
    console.warn('EXPO_PUBLIC_SENTRY_DSN is not set: no crash reports from this build');
    return;
  }
  Sentry.init({
    dsn: DSN,
    environment: Updates.channel || 'local',
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    enableAutoPerformanceTracing: false,
    enableCaptureFailedRequests: false,
    beforeBreadcrumb: keepBreadcrumb,
    beforeSend: scrubEvent,
  });
};
