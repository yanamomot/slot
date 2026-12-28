import type { GuardedClinicChange, ClinicRevert } from '@/data/clinicChange';
import type { RunOnce } from '@/hooks/useSingleFlight';

/** After a save the screen either closes ("leave": every later tap is ignored, even while it fades out)
 * or stays for another save ("stay": only a tap while saving is ignored, as "Відкрити" on a closure). */
export type AfterSave = 'leave' | 'stay';

/** Saves a settings change, then runs `onSaved` with what "Відмінити" needs. When she gave the save up
 * («Закрити» on «Не вдалося зберегти на телефоні») nothing runs, and the next tap tries again. */
export type ClinicSave = (change: GuardedClinicChange, onSaved: (revert: ClinicRevert) => void) => Promise<void>;

/** The save of `useClinicSave` without React: `run` is the screen's `singleFlight`. */
export const clinicSaver =
  (
    changeClinic: (change: GuardedClinicChange) => Promise<ClinicRevert | null>,
    run: RunOnce,
    after: AfterSave,
  ): ClinicSave =>
  (change, onSaved) =>
    run(async () => {
      const revert = await changeClinic(change);
      if (!revert) return false;
      onSaved(revert);
      return after === 'leave';
    });
