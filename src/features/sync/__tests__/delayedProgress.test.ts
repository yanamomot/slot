import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { RestoreProgress } from '@/data/cloud/restore';

import { delayedProgress } from '../delayedProgress';

const DELAY = 1500;

describe('delayedProgress', () => {
  let shown: (RestoreProgress | null)[];
  beforeEach(() => {
    jest.useFakeTimers();
    shown = [];
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows nothing for a reload that ends in time', () => {
    const progress = delayedProgress(DELAY, (step) => shown.push(step));
    progress.update(0, 10);
    jest.advanceTimersByTime(DELAY - 1);
    progress.update(10, 10);
    progress.done();
    jest.advanceTimersByTime(DELAY);
    expect(shown).toEqual([]);
  });

  it('shows the latest progress once the reload holds longer, then hides it', () => {
    const progress = delayedProgress(DELAY, (step) => shown.push(step));
    progress.update(0, 1000);
    progress.update(500, 1000);
    jest.advanceTimersByTime(DELAY);
    progress.update(1000, 1000);
    progress.done();
    expect(shown).toEqual([{ loaded: 500, total: 1000 }, { loaded: 1000, total: 1000 }, null]);
  });
});
