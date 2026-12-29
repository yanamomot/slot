import { describe, expect, it, jest } from '@jest/globals';

import { holdingScreen, singleFlight } from '../useSingleFlight';

describe('singleFlight', () => {
  it('drops a second tap while saving and after a save', async () => {
    const run = singleFlight();
    const action = jest.fn(async () => true);
    await Promise.all([run(action), run(action)]);
    await run(action);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('lets the next tap try again when nothing was saved', async () => {
    const run = singleFlight();
    const action = jest.fn(async () => false);
    await run(action);
    await run(action);
    expect(action).toHaveBeenCalledTimes(2);
  });

  it('passes a throw on and lets the next tap run again', async () => {
    const run = singleFlight();
    const bug = new Error('No time picked');
    const action = jest.fn(async () => {
      throw bug;
    });
    await expect(run(action)).rejects.toBe(bug);
    await expect(run(action)).rejects.toBe(bug);
    expect(action).toHaveBeenCalledTimes(2);
  });
});

describe('holdingScreen', () => {
  const screen = () => {
    const calls: string[] = [];
    return { calls, hold: () => calls.push('hold'), release: () => calls.push('release') };
  };

  it('holds the screen before the save writes and keeps it held after a save', async () => {
    const hold = screen();
    const action = jest.fn(async () => {
      hold.calls.push('save');
      return true;
    });
    await expect(holdingScreen(hold)(action)()).resolves.toBe(true);
    expect(hold.calls).toEqual(['hold', 'save']);
  });

  it('lets the screen draw live data again when nothing was saved', async () => {
    const hold = screen();
    await expect(holdingScreen(hold)(async () => false)()).resolves.toBe(false);
    expect(hold.calls).toEqual(['hold', 'release']);
  });

  it('lets the screen go and passes a throw on', async () => {
    const hold = screen();
    const bug = new Error('No time picked');
    await expect(
      holdingScreen(hold)(async () => {
        throw bug;
      })(),
    ).rejects.toBe(bug);
    expect(hold.calls).toEqual(['hold', 'release']);
  });
});
