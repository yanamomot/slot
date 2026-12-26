import type { AddonPick } from '@/data/types';

import { formatMinutes } from './date';
import { formatPrice } from './money';
import { joinWithDots, lowerFirst } from './text';

/** "Гастроскопія + біопсія, наркоз": a procedure with the add-ons its visit has; the name alone without. */
export const serviceLabel = (serviceName: string, addons: readonly Pick<AddonPick, 'name'>[]): string =>
  addons.length === 0 ? serviceName : `${serviceName} + ${addons.map(({ name }) => lowerFirst(name)).join(', ')}`;

/** "+10 хв · +400 ₴": what an add-on adds to its procedure; nothing when it adds neither. */
export const addonExtra = (minutes: number | null, priceKop: number | null): string | undefined => {
  const parts = [
    ...(minutes === null ? [] : [`+${formatMinutes(minutes)}`]),
    ...(priceKop === null ? [] : [`+${formatPrice(priceKop)}`]),
  ];
  return parts.length > 0 ? joinWithDots(...parts) : undefined;
};
