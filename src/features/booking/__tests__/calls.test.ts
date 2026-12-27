import { describe, expect, it } from '@jest/globals';

import { cancelledBanner } from '../calls';

describe('cancelledBanner', () => {
  it('says when the cancelled visit was to be', () => {
    const banner = cancelledBanner('2026-12-15T08:30:00+02:00', '2026-12-16T09:00:00+02:00');

    expect(banner).toEqual({ title: 'Повторний запис', subtitle: 'Скасований запис на вчора о\u00A008:30' });
  });
});
