import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { commitChange, saveUntilTaken, type Change } from '../commit';
import { queueWrite, type StoredData } from '../db/repository';
import { DEMO_NOW, demoData } from '../demo';

const cancelFirst: Change = (state) => ({
  ...state,
  appointments: state.appointments.map((item, index) => (index === 0 ? { ...item, status: 'cancelled' } : item)),
});

describe('commitChange: the database first, then memory (stage 4, decision 1)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('gives the new data once the database took it', async () => {
    const save = jest.fn(async (_before: StoredData, _after: StoredData) => {});
    const next = await commitChange(demoData, cancelFirst, save, DEMO_NOW);
    if (!next || next === 'outdated') throw new Error('Expected the change to be saved');
    expect(next.appointments[0]?.status).toBe('cancelled');
    expect(save).toHaveBeenCalledWith(demoData, next);
  });

  it('gives null and leaves the data as it was when the database refuses', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const before = structuredClone(demoData);
    const next = await commitChange(
      demoData,
      cancelFirst,
      async () => {
        throw new Error('disk full');
      },
      DEMO_NOW,
    );
    expect(next).toBeNull();
    expect(demoData).toEqual(before);
  });

  it('throws a change that cannot be built, without saving anything', async () => {
    const save = jest.fn(async (_before: StoredData, _after: StoredData) => {});
    await expect(
      commitChange(
        demoData,
        () => {
          throw new Error('No appointment x');
        },
        save,
        DEMO_NOW,
      ),
    ).rejects.toThrow('No appointment x');
    expect(save).not.toHaveBeenCalled();
  });
});

describe('commitChange of a change made on older data', () => {
  it('builds the change at the moment of the write, not of the tap', async () => {
    const save = jest.fn(async (_before: StoredData, _after: StoredData) => {});
    const seen: string[] = [];
    await commitChange(
      demoData,
      (state, now) => {
        seen.push(now);
        return state;
      },
      save,
      '2026-12-15T12:00:00+02:00',
    );
    expect(seen).toEqual(['2026-12-15T12:00:00+02:00']);
  });

  it('saves nothing and says the change is outdated', async () => {
    const save = jest.fn(async (_before: StoredData, _after: StoredData) => {});
    await expect(commitChange(demoData, () => null, save, DEMO_NOW)).resolves.toBe('outdated');
    expect(save).not.toHaveBeenCalled();
  });
});

describe('queueWrite', () => {
  it('runs writes one after another and goes on after a failed one', async () => {
    const order: string[] = [];
    const first = queueWrite(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      order.push('first');
    });
    const failed = queueWrite(async () => {
      order.push('failed');
      throw new Error('refused');
    });
    const last = queueWrite(async () => {
      order.push('last');
      return 'done';
    });
    await first;
    await expect(failed).rejects.toThrow('refused');
    await expect(last).resolves.toBe('done');
    expect(order).toEqual(['first', 'failed', 'last']);
  });
});

describe('saveUntilTaken: «Не вдалося зберегти на телефоні»', () => {
  const saved = { before: demoData, after: demoData };

  it('tries again while she answers "Спробувати ще раз", and gives what was saved', async () => {
    const attempt = jest
      .fn<() => Promise<typeof saved | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(saved);
    const askAgain = jest.fn(async (_refusals: number) => true);
    await expect(saveUntilTaken(attempt, askAgain)).resolves.toBe(saved);
    expect(attempt).toHaveBeenCalledTimes(2);
    expect(askAgain).toHaveBeenCalledTimes(1);
  });

  it('tells the sheet how many times the change was refused', async () => {
    const attempt = jest
      .fn<() => Promise<typeof saved | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(saved);
    const askAgain = jest.fn(async (_refusals: number) => true);
    await saveUntilTaken(attempt, askAgain);
    expect(askAgain.mock.calls).toEqual([[1], [2]]);
  });

  it('gives null once she closes the sheet, without trying again', async () => {
    const attempt = jest.fn(async () => null);
    await expect(saveUntilTaken(attempt, async () => false)).resolves.toBeNull();
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('gives null at once for an outdated change, without asking', async () => {
    const askAgain = jest.fn(async (_refusals: number) => true);
    await expect(saveUntilTaken(async () => 'outdated' as const, askAgain)).resolves.toBeNull();
    expect(askAgain).not.toHaveBeenCalled();
  });

  it('passes a bug on', async () => {
    const attempt = async () => {
      throw new Error('No appointment x');
    };
    await expect(saveUntilTaken(attempt, async () => true)).rejects.toThrow('No appointment x');
  });
});
