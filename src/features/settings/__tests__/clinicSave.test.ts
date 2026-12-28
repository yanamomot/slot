import { describe, expect, it, jest } from '@jest/globals';

import type { ClinicChange, ClinicRevert, GuardedClinicChange } from '@/data/clinicChange';
import { singleFlight } from '@/hooks/useSingleFlight';

import { clinicSaver } from '../clinicSave';

const EMPTY = {
  rooms: [],
  services: [],
  serviceAddons: [],
  workingHours: [],
  dailyBreaks: [],
  closures: [],
  appointments: [],
};
const REVERT: ClinicRevert = { base: EMPTY, next: EMPTY };
const change: ClinicChange = (current) => current;

/** A save that takes a moment, as the database does, so a second tap lands while it runs. */
const slowSave = (result: ClinicRevert | null) =>
  jest.fn(
    (_change: GuardedClinicChange) =>
      new Promise<ClinicRevert | null>((resolve) => {
        setTimeout(() => resolve(result), 1);
      }),
  );

describe('clinicSaver', () => {
  it('saves once for a double tap, and not again after the screen saved and leaves', async () => {
    const changeClinic = slowSave(REVERT);
    const onSaved = jest.fn();
    const save = clinicSaver(changeClinic, singleFlight(), 'leave');
    await Promise.all([save(change, onSaved), save(change, onSaved)]);
    await save(change, onSaved);
    expect(changeClinic).toHaveBeenCalledTimes(1);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onSaved).toHaveBeenCalledWith(REVERT);
  });

  it('on a screen that stays, ignores only the tap while saving', async () => {
    const changeClinic = slowSave(REVERT);
    const save = clinicSaver(changeClinic, singleFlight(), 'stay');
    await Promise.all([save(change, jest.fn()), save(change, jest.fn())]);
    await save(change, jest.fn());
    expect(changeClinic).toHaveBeenCalledTimes(2);
  });

  it('runs nothing after a save she gave up, and lets her try again', async () => {
    const changeClinic = slowSave(null);
    const onSaved = jest.fn();
    const save = clinicSaver(changeClinic, singleFlight(), 'leave');
    await save(change, onSaved);
    await save(change, onSaved);
    expect(changeClinic).toHaveBeenCalledTimes(2);
    expect(onSaved).not.toHaveBeenCalled();
  });
});
