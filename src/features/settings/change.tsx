import { createContext, useContext, useState, type ReactNode } from 'react';

import type { ClinicChange } from '@/data/clinicChange';
import type { Appointment, ClinicState } from '@/data/types';
import type { DayKey } from '@/format/date';
import { countAppointments } from '@/format/plural';

import { choicesChanged, proposeResolutions, type Resolution, type SaveEnding } from './conflicts';
import { readSavedChange, toggleCalled, writeSavedChange, type SavedChange } from './savedChange';

// A change of the settings that leaves visits outside the schedule, held between the editor and the
// screen that moves those visits (9.5, 10.6, 11.4), like the state of a two-page form.

export type PendingChange = {
  /** The settings change, without the moves of the visits. */
  apply: ClinicChange;
  conflicts: readonly Appointment[];
  /** Under the title: "2 записи накладаються". */
  subtitle: string;
  /** The main button: "Перенести й зберегти". */
  saveLabel: string;
  /** How the button ends when every visit is cancelled instead: "Скасувати записи й закрити". */
  saveEnding: SaveEnding;
  /** The end of the toast after the visits: "тривалість змінено". */
  done: string;
  /** The list the change was started from, shown again once it is saved. */
  returnTo: '/settings' | '/clinic/services';
};

type ChangeValue = {
  change: PendingChange | null;
  resolutions: readonly Resolution[];
  /** Whether she chose anything other than the proposed times. */
  changed: boolean;
  /** Holds a change and gives every conflict the nearest free time in `clinic` as changed. */
  start: (change: PendingChange, clinic: ClinicState, now: string) => void;
  /** Another time or a cancel for one conflict ("Інший час", "Скасувати запис"). */
  resolve: (resolution: Resolution) => void;
  /** The day "Інший час" shows; its calendar changes it. */
  choiceDay: DayKey | null;
  browse: (day: DayKey) => void;
  /** Kept on the phone until `dismiss`, so a restart of the app does not lose whom to call. */
  saved: SavedChange | null;
  finish: (saved: Omit<SavedChange, 'called'>) => void;
  /** "Подзвонили" on a card of the list of whom to call; kept with the list. */
  markCalled: (visitId: string) => void;
  /** "Готово" on the list of whom to call. */
  dismiss: () => void;
};

const ChangeContext = createContext<ChangeValue | null>(null);

export const ChangeProvider = ({ children }: { children: ReactNode }) => {
  const [held, setHeld] = useState<{
    change: PendingChange;
    proposed: readonly Resolution[];
    resolutions: readonly Resolution[];
  } | null>(null);
  const [choiceDay, setChoiceDay] = useState<DayKey | null>(null);
  const [saved, setSaved] = useState(readSavedChange);
  const value: ChangeValue = {
    change: held?.change ?? null,
    resolutions: held?.resolutions ?? [],
    changed: held !== null && choicesChanged(held.proposed, held.resolutions),
    start: (change, clinic, now) => {
      const proposed = proposeResolutions(change.apply(clinic), change.conflicts, now);
      setHeld({ change, proposed, resolutions: proposed });
    },
    resolve: (resolution) =>
      setHeld((current) => {
        if (!current) throw new Error('No change to resolve');
        return {
          ...current,
          resolutions: current.resolutions.map((item) =>
            item.appointmentId === resolution.appointmentId ? resolution : item,
          ),
        };
      }),
    choiceDay,
    browse: setChoiceDay,
    saved,
    finish: (finished) => {
      const next = { ...finished, called: [] };
      writeSavedChange(next);
      setSaved(next);
    },
    markCalled: (visitId) => {
      if (!saved) throw new Error('No list of whom to call');
      const next = toggleCalled(saved, visitId);
      writeSavedChange(next);
      setSaved(next);
    },
    // `saved` stays, so the screen does not redirect while it leaves.
    dismiss: () => writeSavedChange(null),
  };
  return <ChangeContext.Provider value={value}>{children}</ChangeContext.Provider>;
};

export const useChange = (): ChangeValue => {
  const value = useContext(ChangeContext);
  if (!value) {
    throw new Error('useChange must be used inside <ChangeProvider>');
  }
  return value;
};

/** "2 записи перенесено, 1 запис скасовано": what the save did to the visits, for the toast. */
export const resolvedText = (resolutions: readonly Resolution[]): string[] => {
  const moved = resolutions.filter(({ action }) => action.kind === 'move').length;
  const cancelled = resolutions.filter(({ action }) => action.kind === 'cancel').length;
  return [
    ...(moved > 0 ? [`${countAppointments(moved)} перенесено`] : []),
    ...(cancelled > 0 ? [`${countAppointments(cancelled)} скасовано`] : []),
  ];
};
