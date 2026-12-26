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
