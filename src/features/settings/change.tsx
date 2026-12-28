import { createContext, useContext, useState, type ReactNode } from 'react';

import type { ClinicChange } from '@/data/clinicChange';
import { useData } from '@/data/store';
import type { Appointment, ClinicState } from '@/data/types';
import type { DayKey } from '@/format/date';
import { countAppointments } from '@/format/plural';

import { choicesChanged, currentChoices, proposeResolutions, type Resolution, type SaveEnding } from './conflicts';
import { readSavedChange, toggleCalled, writeSavedChange, type SavedChange } from './savedChange';

// A change of the settings that leaves visits outside the schedule, held between the editor and the
// screen that moves those visits (9.5, 10.6, 11.4), like the state of a two-page form.

export type PendingChange = {
  /** The settings change, without the moves of the visits. */
  apply: ClinicChange;
  conflicts: readonly Appointment[];
  /** Under the title, for the visits now on the list: "2 записи накладаються". */
  subtitle: (count: number) => string;
  /** The main button: "Перенести й зберегти". */
  saveLabel: (count: number) => string;
  /** How the button ends when every visit is cancelled instead: "Скасувати записи й закрити". */
  saveEnding: SaveEnding;
  /** The end of the toast after the visits: "тривалість змінено". */
  done: string;
  /** The list the change was started from, shown again once it is saved. */
  returnTo: '/settings' | '/clinic/services';
};

/** A change being resolved, with the moment its list was opened. */
type OpenedChange = PendingChange & { since: string };

type ChangeValue = {
  change: OpenedChange | null;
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
    change: OpenedChange;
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
      setHeld({ change: { ...change, since: now }, proposed, resolutions: proposed });
    },
    resolve: (resolution) =>
      setHeld((current) => {
        if (!current) throw new Error('No change to resolve');
        // A visit that came onto the list later has no choice held for it yet.
        const others = current.resolutions.filter((item) => item.appointmentId !== resolution.appointmentId);
        return { ...current, resolutions: [...others, resolution] };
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

/** The list of "Перенести записи" as the records are now; null with no change held. */
export const useConflictList = () => {
  const { change, resolutions } = useChange();
  const { clinic, now } = useData();
  return change && currentChoices(clinic, change.apply, resolutions, change.since, now);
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
