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

/** The picks with one add-on ticked or unticked, in the clinic's order. A pick kept from before stays
 * as the visit has it, even when the add-on has changed or been hidden since. */
export const togglePick = (
  catalogue: readonly ServiceAddon[],
  picks: readonly AddonPick[],
  addonId: string,
): AddonPick[] => {
  if (picks.some(({ id }) => id === addonId)) return picks.filter(({ id }) => id !== addonId);
  const addon = catalogue.find(({ id }) => id === addonId);
  if (!addon) throw new Error(`No add-on ${addonId}`);
  const order = (pick: AddonPick) => catalogue.findIndex(({ id }) => id === pick.id);
  return [...picks, pickOf(addon)].sort((a, b) => order(a) - order(b));
};
