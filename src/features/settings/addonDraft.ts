import type { ServiceAddon } from '@/data/types';
import { KOPECKS_PER_HRYVNIA } from '@/format/money';

// The add-ons of a procedure as its settings screen edits them: typed text, turned into add-ons on save.

export type AddonDraft = {
  id: string;
  name: string;
  /** Digits only; empty or 0 means the add-on adds no time. */
  minutes: string;
  /** Whole hryvnias, digits only; empty means it has no price of its own. */
  price: string;
};

/** The add-ons the procedure offers now, in their order; hidden ones are not edited. */
export const addonDraftsOf = (addons: readonly ServiceAddon[], serviceId: string): AddonDraft[] =>
  addons
    .filter((item) => item.serviceId === serviceId && !item.hidden)
    .map((item) => ({
      id: item.id,
      name: item.name,
      minutes: item.durationMin === null ? '' : String(item.durationMin),
      price: item.priceKop === null ? '' : String(item.priceKop / KOPECKS_PER_HRYVNIA),
    }));

const isBlank = (draft: AddonDraft): boolean => draft.name.trim() === '' && draft.minutes === '' && draft.price === '';

/** Minutes or a price typed without a name: the procedure cannot be saved until it gets one. A row left
 * empty is no fault, it is simply not saved. */
export const addonNameMissing = (draft: AddonDraft): boolean => draft.name.trim() === '' && !isBlank(draft);

/** What is saved: the filled rows in their order, the empty ones left out. */
export const addonsOfDrafts = (drafts: readonly AddonDraft[], serviceId: string): ServiceAddon[] =>
  drafts
    .filter((draft) => !isBlank(draft))
    .map((draft) => {
      if (addonNameMissing(draft)) throw new Error('Save is enabled only when every add-on has a name');
      const minutes = Number(draft.minutes);
      return {
        id: draft.id,
        serviceId,
        name: draft.name.trim(),
        durationMin: minutes > 0 ? minutes : null,
        priceKop: draft.price === '' ? null : Number(draft.price) * KOPECKS_PER_HRYVNIA,
        hidden: false,
      };
    });
