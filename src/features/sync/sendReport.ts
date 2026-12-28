import * as Sentry from '@sentry/react-native';

import { reportError } from '@/features/crashes/reportProblem';
import { hidePrivate } from '@/features/crashes/scrub';

/** What went wrong, so Yana gets the report (`buildReport`) without a tap: the cloud refused changes
 * (13.7), a day without the cloud (K2), the restore broke off (13.11), the phone's database refused a change
 * twice, the records stayed on the phone after a sign-out, the sign-out itself failed. */
export type ReportTrigger = 'refused' | 'stuck' | 'restore-failed' | 'save-failed' | 'wipe-failed' | 'sign-out-failed';

const REPORT_FILE = 'sync-report.txt';

const sent = new Set<ReportTrigger>();

/**
 * Sends the report to Sentry as one event, its text attached; Sentry keeps it on the phone until there is
 * internet. Each trigger goes once per start of the app: a banner shows again on every render and return.
 */
export const sendSyncReport = (trigger: ReportTrigger, build: () => Promise<string>) => {
  if (sent.has(trigger)) return;
  sent.add(trigger);
  build().then(
    (text) => {
      // `scrubEvent` sees the event, not its attachments: the text is cleaned here.
      Sentry.captureEvent(
        { message: `Sync report: ${trigger}`, level: 'warning', tags: { report: trigger } },
        { attachments: [{ filename: REPORT_FILE, data: hidePrivate(text), contentType: 'text/plain' }] },
      );
    },
    (error: unknown) => reportError('Could not build the sync report', error),
  );
};
