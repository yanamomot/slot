import { describe, expect, it, jest } from '@jest/globals';

import { singleFlight } from '../useSingleFlight';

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
