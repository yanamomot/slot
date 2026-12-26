import type { AddonPick } from '@/data/types';

import { lowerFirst } from './text';

/** "Гастроскопія + біопсія, наркоз": a procedure with the add-ons its visit has; the name alone without. */
export const serviceLabel = (serviceName: string, addons: readonly Pick<AddonPick, 'name'>[]): string =>
  addons.length === 0 ? serviceName : `${serviceName} + ${addons.map(({ name }) => lowerFirst(name)).join(', ')}`;
