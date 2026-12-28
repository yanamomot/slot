import { useState } from 'react';

/** Runs `action` unless an earlier one is running or has saved. */
export type RunOnce = (action: () => Promise<boolean>) => Promise<void>;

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

/** One `singleFlight` for the life of a screen. What it gives never rejects, so a button can call it as
 * it is: a bug thrown by the action is drawn as a throw, and the ErrorBoundary shows the crash screen and
 * reports it, instead of the tap doing nothing. */
export const useSingleFlight = (): RunOnce => {
  const [run] = useState(singleFlight);
  const [bug, setBug] = useState<Error | null>(null);
  if (bug) throw bug;
  return (action) =>
    run(action).catch((error: unknown) => {
      setBug(error instanceof Error ? error : new Error('A guarded action failed', { cause: error }));
    });
};
