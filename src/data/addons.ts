import { z } from 'zod';

import { AppError } from './appError';
import type { AddonPick, Service, ServiceAddon } from './types';

// The add-ons a visit keeps (docs: the add-ons design, the snapshot): stored as JSON text on the phone
// and as jsonb in the cloud, in one shape, so a visit travels either way as it is.

/** One list of picks, as the phone stores it and the cloud sends it. */
export const ADDON_PICKS = z.array(
  z.strictObject({
    id: z.string().min(1),
    name: z.string().min(1),
    minutes: z.number().int().positive().nullable(),
    priceKop: z.number().int().nonnegative().nullable(),
  }),
);

/** The stored text of a visit's add-ons as a list; anything else means the file was changed by
 * something else, so it throws instead of guessing. */
export const parseAddonPicks = (text: string): AddonPick[] => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error: unknown) {
    throw new AppError('bad-local-row', `The add-ons are not JSON: ${text}`, { cause: error });
  }
  const parsed = ADDON_PICKS.safeParse(value);
  if (!parsed.success) throw new AppError('bad-local-row', `Bad add-ons ${text}: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
};

export const pickOf = (addon: ServiceAddon): AddonPick => ({
  id: addon.id,
  name: addon.name,
  minutes: addon.durationMin,
  priceKop: addon.priceKop,
});

export const addonMinutes = (picks: readonly AddonPick[]): number =>
  picks.reduce((sum, pick) => sum + (pick.minutes ?? 0), 0);

export const addonPriceKop = (picks: readonly AddonPick[]): number =>
  picks.reduce((sum, pick) => sum + (pick.priceKop ?? 0), 0);

/** The length and price of a procedure with its add-ons. */
export const totalsOf = (
  service: Pick<Service, 'durationMin' | 'priceKop'>,
  picks: readonly AddonPick[],
): { durationMin: number; priceKop: number } => ({
  durationMin: service.durationMin + addonMinutes(picks),
  priceKop: service.priceKop + addonPriceKop(picks),
});
