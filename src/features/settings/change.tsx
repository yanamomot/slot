import { createContext, useContext, useState, type ReactNode } from 'react';

import type { ClinicChange } from '@/data/clinicChange';
import type { UndoOffer } from '@/data/store';
import type { Appointment, ClinicState } from '@/data/types';
import type { DayKey } from '@/format/date';
import { countAppointments } from '@/format/plural';

import { proposeResolutions, type Resolution } from './conflicts';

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
  /** The end of the toast after the visits: "тривалість змінено". */
  done: string;
  /** The list the change was started from, shown again once it is saved. */
  returnTo: '/settings' | '/clinic/services';
};

/** A change saved together with the moves: whom to call, and the "Відмінити" offered after that. */
export type SavedChange = {
  /** The moved and cancelled visits as they were before. */
  visits: readonly Appointment[];
  offer: Omit<UndoOffer, 'key'>;
  returnTo: PendingChange['returnTo'];
};

type ChangeValue = {
  change: PendingChange | null;
  resolutions: readonly Resolution[];
  /** Holds a change and gives every conflict the nearest free time in `clinic` as changed. */
  start: (change: PendingChange, clinic: ClinicState, now: string) => void;
  /** Another time or a cancel for one conflict ("Інший час", "Скасувати запис"). */
  resolve: (resolution: Resolution) => void;
  /** The day "Інший час" shows; its calendar changes it. */
  choiceDay: DayKey | null;
  browse: (day: DayKey) => void;
  saved: SavedChange | null;
  finish: (saved: SavedChange) => void;
};

const ChangeContext = createContext<ChangeValue | null>(null);

export const ChangeProvider = ({ children }: { children: ReactNode }) => {
  const [held, setHeld] = useState<{ change: PendingChange; resolutions: readonly Resolution[] } | null>(null);
  const [choiceDay, setChoiceDay] = useState<DayKey | null>(null);
  const [saved, setSaved] = useState<SavedChange | null>(null);
  const value: ChangeValue = {
    change: held?.change ?? null,
    resolutions: held?.resolutions ?? [],
    start: (change, clinic, now) =>
      setHeld({ change, resolutions: proposeResolutions(change.apply(clinic), change.conflicts, now) }),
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
    finish: setSaved,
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
