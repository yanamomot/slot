import type { RestoreProgress } from '@/data/cloud/restore';

/**
 * The progress of a full reload, shown only once it has held the phone longer than `delayMs` (13.4):
 * a reload that ends sooner passes unseen, with the old records on screen all the while.
 * `show(null)` hides it again when `done` is called.
 */
export const delayedProgress = (delayMs: number, show: (progress: RestoreProgress | null) => void) => {
  let latest: RestoreProgress | null = null;
  let shown = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    update: (loaded: number, total: number) => {
      latest = { loaded, total };
      if (shown) show(latest);
      else
        timer ??= setTimeout(() => {
          shown = true;
          show(latest);
        }, delayMs);
    },
    done: () => {
      if (timer !== null) clearTimeout(timer);
      if (shown) show(null);
    },
  };
};
