import { describe, expect, it } from '@jest/globals';
import type { ErrorEvent } from '@sentry/react-native';

import { hidePrivate, keepBreadcrumb, scrubEvent } from '../scrub';

describe('hidePrivate', () => {
  it.each([
    ['+380671234567'],
    ['380671234567'],
    ['0671234567'],
    ['067 123 45 67'],
    ['067-123-45-67'],
    ['+48512345678'],
    ['+48 512 345 678'],
    ['+1-202-555-0143'],
  ])('hides %s', (phone) => {
    expect(hidePrivate(`Key (phone)=(${phone}) already exists`)).toBe('Key (phone)=(***) already exists');
  });

  it('hides the pass of a signed link', () => {
    expect(hidePrivate('Failed: https://cloud.test/object/sign/releases/a.apk?token=eyJh.b-c_d and more')).toBe(
      'Failed: https://cloud.test/object/sign/releases/a.apk?token=*** and more',
    );
  });

  it('keeps ids, dates and short numbers', () => {
    const text = 'No visit 8f14e45f-ceea-4672-9a7b-1f2c3d4e5f60 on 2026-12-25 at 10:00, 3 rows';
    expect(hidePrivate(text)).toBe(text);
  });
});

describe('keepBreadcrumb', () => {
  it('keeps navigation without phones in its message', () => {
    expect(keepBreadcrumb({ category: 'navigation', message: 'to /book after 0671234567' })).toEqual({
      category: 'navigation',
      message: 'to /book after ***',
    });
  });

  it.each([['console'], ['ui.touch'], ['http'], ['fetch'], [undefined]])('leaves out %s', (category) => {
    expect(keepBreadcrumb({ category, message: 'Мельник Тарас' })).toBeNull();
  });
});

describe('scrubEvent', () => {
  it('hides phones in the message and exceptions and drops unsafe breadcrumbs', () => {
    const event: ErrorEvent = {
      type: undefined,
      message: 'Failed for +380671234567',
      exception: { values: [{ type: 'Error', value: 'duplicate 067 123 45 67' }, { type: 'TypeError' }] },
      breadcrumbs: [
        { category: 'console', message: 'patient 0671234567' },
        { category: 'app.lifecycle', message: 'background' },
      ],
    };

    expect(scrubEvent(event)).toEqual({
      type: undefined,
      message: 'Failed for ***',
      exception: {
        values: [
          { type: 'Error', value: 'duplicate ***' },
          { type: 'TypeError', value: undefined },
        ],
      },
      breadcrumbs: [{ category: 'app.lifecycle', message: 'background' }],
    });
  });

  it('leaves an event without texts as it is', () => {
    const event: ErrorEvent = { type: undefined, event_id: 'abc' };
    expect(scrubEvent(event)).toEqual({
      type: undefined,
      event_id: 'abc',
      message: undefined,
      exception: undefined,
      breadcrumbs: undefined,
    });
  });
});
