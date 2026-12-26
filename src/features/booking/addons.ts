import { addonMinutes, addonPriceKop, pickOf } from '@/data/addons';
import type { AddonPick, Service, ServiceAddon } from '@/data/types';

// The add-ons ticked for a procedure on step 2 (2.3): what they make of its length and price.

/** The add-ons a procedure offers now, in the clinic's order. */
export const addonsOf = (addons: readonly ServiceAddon[], serviceId: string): ServiceAddon[] =>
  addons.filter((item) => item.serviceId === serviceId && !item.hidden);

/** The ticked add-ons as a visit keeps them, in the clinic's order. */
export const picksOf = (addons: readonly ServiceAddon[], ids: readonly string[]): AddonPick[] =>
  addons.filter(({ id }) => ids.includes(id)).map(pickOf);

/** The procedure with its add-ons: the length free time is looked for with, and the price to pay. */
export const withPicks = (service: Service, picks: readonly AddonPick[]): Service => ({
  ...service,
  durationMin: service.durationMin + addonMinutes(picks),
  priceKop: service.priceKop + addonPriceKop(picks),
});

/** The same add-ons, whatever their order. */
export const sameAddons = (a: readonly AddonPick[], b: readonly AddonPick[]): boolean =>
  a.length === b.length && a.every(({ id }) => b.some((pick) => pick.id === id));

/** The add-ons to tick for a procedure: the ones it offers now, then the ones of `kept` it no longer
 * offers. An add-on the visit has (`kept`) shows as the visit keeps it, with its minutes and price of
 * then, so what is shown is what is saved, and a hidden one can still be taken off and ticked back. */
export const addonRowsOf = (
  catalogue: readonly ServiceAddon[],
  serviceId: string,
  kept: readonly AddonPick[],
): AddonPick[] => {
  const offered = addonsOf(catalogue, serviceId).map(
    (addon) => kept.find(({ id }) => id === addon.id) ?? pickOf(addon),
  );
  return [...offered, ...kept.filter((pick) => !offered.some(({ id }) => id === pick.id))];
};

/** The picks with one row ticked or unticked, in the order of the rows. */
export const toggleRow = (rows: readonly AddonPick[], picks: readonly AddonPick[], rowId: string): AddonPick[] =>
  picks.some(({ id }) => id === rowId)
    ? picks.filter(({ id }) => id !== rowId)
    : rows.filter(({ id }) => id === rowId || picks.some((pick) => pick.id === id));
