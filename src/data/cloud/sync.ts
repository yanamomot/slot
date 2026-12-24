import type { LocalDb } from '../db/local';
import { pullChanges, type CloudReader, type PullResult } from './pull';
import { pushOutbox, type CloudWriter, type PushResult } from './push';

export type Cloud = { send: CloudWriter; read: CloudReader };

/** How one sync ended: what went up and what came down, or why it stopped. */
export type SyncOutcome =
  | { kind: 'done'; sent: number; rejected: number; pulled: number }
  | Exclude<PushResult, { kind: 'done' }>
  | Exclude<PullResult, { kind: 'done' }>;

/** Sends the queue, then takes the cloud's changes. The push goes first, so a pull never meets the
 * phone's own changes still on their way, and a stamp from the push spares the pull reading them back. */
export const syncOnce = async (db: LocalDb, cloud: Cloud): Promise<SyncOutcome> => {
  const pushed = await pushOutbox(db, cloud.send);
  if (pushed.kind !== 'done') return pushed;
  const pulled = await pullChanges(db, cloud.read);
  if (pulled.kind !== 'done') return pulled;
  return { kind: 'done', sent: pushed.sent, rejected: pushed.rejected, pulled: pulled.changed };
};
