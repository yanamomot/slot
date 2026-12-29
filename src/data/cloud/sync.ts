import type { LocalDb } from '../db/local';
import {
  cloudFellBehind,
  markReloadDue,
  pullChanges,
  type CloudCounter,
  type CloudReader,
  type PullResult,
} from './pull';
import { pushOutbox, type CloudWriter, type PushResult } from './push';

export type Cloud = { send: CloudWriter; read: CloudReader; count: CloudCounter };

/** How one sync ended: what went up and what came down, or why it stopped. `requeued`: rows a full
 * reload found missing in the cloud; they go up with the next push. */
export type SyncOutcome =
  | { kind: 'done'; sent: number; rejected: number; pulled: number; requeued: number }
  | Exclude<PushResult, { kind: 'done' }>
  | Exclude<PullResult, { kind: 'done' }>;

/** Sends the queue, then takes the cloud's changes. The push goes first, so a pull never meets the
 * phone's own changes still on their way, and a stamp from the push spares the pull reading them back.
 * `full`: the phone was away from the cloud too long, so it reads everything again (docs: data rules);
 * only after the queue went up, and the rows still queued stay as they are. */
export type SyncOptions = {
  full?: boolean;
  /** The writing of a full reload, page by page (pullChanges). */
  onApplied?: (applied: number, total: number) => void;
};

export const syncOnce = async (
  db: LocalDb,
  cloud: Cloud,
  { full = false, onApplied }: SyncOptions = {},
): Promise<SyncOutcome> => {
  // Judged before the push: once the queue went up on a cloud put back from a backup, its newest version
  // may reach the phone's last again, and the rows written after the backup would never be sent.
  const behind = full ? { ok: true as const, behind: true } : await cloudFellBehind(db, cloud.read);
  if (!behind.ok) return behind.result;
  // Kept on disk: if the app stops after the push, the next sync still owes the full reload.
  if (behind.behind) await markReloadDue(db);
  const pushed = await pushOutbox(db, cloud.send);
  if (pushed.kind !== 'done') return pushed;
  const pulled = await pullChanges(db, cloud.read, { fromScratch: behind.behind, onApplied });
  if (pulled.kind !== 'done') return pulled;
  const { sent, rejected } = pushed;
  return { kind: 'done', sent, rejected, pulled: pulled.changed, requeued: pulled.requeued };
};
