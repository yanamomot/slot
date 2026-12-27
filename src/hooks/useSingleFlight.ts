import { useState } from 'react';

/** Runs an action unless one has been let through already: a second tap must not save twice. The action
 * answers whether it saved; after "no" the next tap runs it again. */
export const singleFlight = () => {
  let taken = false;
  return async (action: () => Promise<boolean>): Promise<void> => {
    if (taken) return;
    taken = true;
    taken = await action();
  };
};

/** One `singleFlight` for the life of a screen. */
export const useSingleFlight = () => useState(singleFlight)[0];
