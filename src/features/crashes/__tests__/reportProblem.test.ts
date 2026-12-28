import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { captureException, captureMessage } from '@sentry/react-native';

import { reportError, reportErrorOnce, reportProblem } from '../reportProblem';

describe('the handled failures', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('sends a refusal once, however often it comes back, and each different one', () => {
    reportProblem('Refused', 'rooms, 23514');
    reportProblem('Refused', 'rooms, 23514');
    reportProblem('Refused', 'patients, 23505');
    expect(jest.mocked(captureMessage).mock.calls).toEqual([
      ['Refused: rooms, 23514', 'error'],
      ['Refused: patients, 23505', 'error'],
    ]);
  });

  it('sends a caught error with the step that failed', () => {
    const error = new Error('disk full');
    reportError('Could not save', error);
    expect(captureException).toHaveBeenCalledWith(error, { tags: { failure: 'Could not save' } });
  });

  it('sends an error a timer meets again only once per kind, and still prints each one', () => {
    const first = new TypeError('no call');
    reportErrorOnce('Could not check the call on the line', first);
    reportErrorOnce('Could not check the call on the line', new TypeError('no call again'));
    const other = new RangeError('bad index');
    reportErrorOnce('Could not check the call on the line', other);
    expect(jest.mocked(captureException).mock.calls).toEqual([
      [first, { tags: { failure: 'Could not check the call on the line' } }],
      [other, { tags: { failure: 'Could not check the call on the line' } }],
    ]);
    const printed = jest
      .mocked(console.error)
      .mock.calls.filter(([what]) => what === 'Could not check the call on the line');
    expect(printed).toHaveLength(3);
  });
});
