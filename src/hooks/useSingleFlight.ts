import { useState } from 'react';

import { useScreenHold, type ScreenHold } from '@/data/screenHold';

/** Runs `action` unless an earlier one is running or has saved. */
export type RunOnce = (action: () => Promise<boolean>) => Promise<void>;

/** After a save the screen either closes ("leave": every later tap is ignored, even while it fades out)
 * or stays for another save ("stay": only a tap while saving is ignored, as "Відкрити" on a closure). */
export type AfterSave = 'leave' | 'stay';

/** Runs an action unless one has been let through already: a second tap must not save twice. The action
 * answers whether it saved; after "no" the next tap runs it again. An action that throws frees the next
 * tap too, and the throw goes on to the caller. */
export const singleFlight = (): RunOnce => {
  let taken = false;
  return async (action) => {
    if (taken) return;
    taken = true;
    try {
      taken = await action();
    } catch (error) {
      taken = false;
      throw error;
    }
  };
};

/** A save that closes its screen: the screen keeps the data of the tap while it saves and leaves
 * (`ScreenDataProvider`), and draws live data again when nothing was saved or the save threw. */
export const holdingScreen =
  ({ hold, release }: ScreenHold) =>
  (action: () => Promise<boolean>) =>
  async (): Promise<boolean> => {
    hold();
    try {
      const saved = await action();
      if (!saved) release();
      return saved;
    } catch (error) {
      release();
      throw error;
    }
  };

/** One `singleFlight` for the life of a screen. `after` says whether a save closes the screen: then the
 * screen keeps showing what she tapped on until it is gone. What it gives never rejects, so a button can
 * call it as it is: a bug thrown by the action is drawn as a throw, and the ErrorBoundary shows the crash
 * screen and reports it, instead of the tap doing nothing. */
export const useSingleFlight = (after: AfterSave): RunOnce => {
  const [run] = useState(singleFlight);
  const [bug, setBug] = useState<Error | null>(null);
  const screen = useScreenHold();
  if (bug) throw bug;
  const guarded = after === 'leave' && screen ? holdingScreen(screen) : (action: () => Promise<boolean>) => action;
  return (action) =>
    run(guarded(action)).catch((error: unknown) => {
      setBug(error instanceof Error ? error : new Error('A guarded action failed', { cause: error }));
    });
};
