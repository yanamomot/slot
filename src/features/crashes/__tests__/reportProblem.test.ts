import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { addBreadcrumb, captureException, captureMessage } from '@sentry/react-native';

import { logEvent } from '../errorLog';
import { noteExpected, reportError, reportErrorOnce, reportProblem } from '../reportProblem';

jest.mock('../errorLog', () => ({ logEvent: jest.fn() }));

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

  it('keeps every expected outcome in the log and beside a later report, never as an issue of its own', () => {
    noteExpected('A change was dropped as outdated', 'book');
    noteExpected('A change was dropped as outdated', 'book');
    expect(jest.mocked(logEvent).mock.calls).toEqual([
      ['A change was dropped as outdated: book'],
      ['A change was dropped as outdated: book'],
    ]);
    expect(jest.mocked(addBreadcrumb).mock.calls).toEqual([
      [{ category: 'expected', level: 'warning', message: 'A change was dropped as outdated: book' }],
      [{ category: 'expected', level: 'warning', message: 'A change was dropped as outdated: book' }],
    ]);
    expect(captureMessage).not.toHaveBeenCalled();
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
