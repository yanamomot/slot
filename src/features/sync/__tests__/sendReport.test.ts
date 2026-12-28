import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { captureEvent, captureException } from '@sentry/react-native';

import { sendSyncReport } from '../sendReport';

// The report is built asynchronously (the refused rows come from the database): let it settle.
const settle = () => new Promise((resolve) => setImmediate(resolve));

// Each trigger goes once per start of the app, and a test file is one start: each test takes its own.
describe('sendSyncReport', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // `buildReport` hides phones in the free text; the text goes as it was built, row ids whole.
  it('sends one warning with the report attached as it was built', async () => {
    sendSyncReport('refused', () => Promise.resolve('Slot sync report\npatients 00000000-0000-4000-8000-380671234567'));
    await settle();
    expect(captureEvent).toHaveBeenCalledTimes(1);
    expect(captureEvent).toHaveBeenCalledWith(
      { message: 'Sync report: refused', level: 'warning', tags: { report: 'refused' } },
      {
        attachments: [
          {
            filename: 'sync-report.txt',
            data: 'Slot sync report\npatients 00000000-0000-4000-8000-380671234567',
            contentType: 'text/plain',
          },
        ],
      },
    );
  });

  it('sends a trigger only once per start, and does not even build the report again', async () => {
    const build = jest.fn(() => Promise.resolve('Slot sync report'));
    sendSyncReport('stuck', build);
    sendSyncReport('stuck', build);
    await settle();
    sendSyncReport('stuck', build);
    await settle();
    expect(build).toHaveBeenCalledTimes(1);
    expect(captureEvent).toHaveBeenCalledTimes(1);
  });

  it('reports a report that could not be built, and sends no empty one', async () => {
    const error = new Error('database closed');
    sendSyncReport('save-failed', () => Promise.reject(error));
    await settle();
    expect(captureEvent).not.toHaveBeenCalled();
    expect(captureException).toHaveBeenCalledWith(error, { tags: { failure: 'Could not build the sync report' } });
  });
});
