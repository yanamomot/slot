import { NBSP } from './text';

// Prices are stored in kopecks and shown in whole hryvnias, the way the clinic writes them.

export const KOPECKS_PER_HRYVNIA = 100;

/** "1 800 ₴": digits grouped by three, never split across lines. */
export const formatPrice = (kopecks: number): string => {
  const hryvnias = Math.round(kopecks / KOPECKS_PER_HRYVNIA);
  return `${String(hryvnias).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)}${NBSP}₴`;
};
