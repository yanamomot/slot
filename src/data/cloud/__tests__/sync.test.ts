import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { SYNC_PULL_OVERLAP } from '@/config';
import { demoData } from '@/data/demo';
import { demoId } from '@/data/demoIds';

import { migrate } from '../../db/migrate';
import { nodeDb } from '../../db/nodeDb.testing';
import { countQueued, EMPTY_DATA, saveChanges } from '../../db/repository';
import { pullChanges, type CloudReader } from '../pull';
import type { CloudFailure, CloudWriter } from '../push';
import { syncOnce, type Cloud } from '../sync';

const [room] = demoData.rooms;
if (!room) throw new Error('The demo day needs a room');

// A version far enough up that an ordinary pull does not start from the beginning.
const VERSION = SYNC_PULL_OVERLAP + 10;
const STAMPS = { created_at: '2026-12-01T08:00:00+00:00', updated_at: '2026-12-01T08:00:00+00:00', deleted: false };
const CLOUD_ROOM = {
  id: room.id,
  name: room.name,
  color: room.color,
  hidden: room.hidden,
  ...STAMPS,
  version: VERSION,
};

/** A cloud that holds one room and notes what it was asked, in order; either direction can be cut. */
const fakeCloud = () => {
  const requests: string[] = [];
  const asked: { table: string; columns: readonly string[]; limit: number }[] = [];
  let readFails: CloudFailure['kind'] | null = null;
  let sendFails: CloudFailure['kind'] | null = null;
  let cloudRoom: Record<string, unknown> = CLOUD_ROOM;
  let version = VERSION;
  const read: CloudReader = async (table, columns, afterVersion, limit) => {
    requests.push(`read ${table} after ${afterVersion}`);
    asked.push({ table, columns, limit });
    if (readFails) return { ok: false, failure: { kind: readFails, message: readFails } };
    return { ok: true, rows: table === 'rooms' && afterVersion < VERSION ? [cloudRoom] : [] };
  };
  const send: CloudWriter = async (table, rows) => {
    requests.push(`send ${table}`);
    if (sendFails) return { ok: false, failure: { kind: sendFails, message: sendFails } };
    return {
      ok: true,
      stamps: rows.map((row) => ({ id: String(row.id), version: ++version, updatedAt: STAMPS.updated_at })),
    };
  };
  const link: Cloud = { read, send, count: async () => ({ ok: true, count: 1 }) };
  return {
    link,
    requests,
    asked,
    /** The cloud's room becomes a row the phone cannot read. */
    spoilRoom: () => {
      cloudRoom = { ...CLOUD_ROOM, color: 'not a colour' };
    },
    cutReads: (kind: CloudFailure['kind']) => {
      readFails = kind;
    },
    cutSends: (kind: CloudFailure['kind']) => {
      sendFails = kind;
    },
  };
};

describe('syncOnce', () => {
  let db: ReturnType<typeof nodeDb>;
  let cloud: ReturnType<typeof fakeCloud>;
  const change = () =>
    saveChanges(db, EMPTY_DATA, { ...EMPTY_DATA, rooms: [{ ...room, id: demoId('room-us'), name: 'УЗІ' }] });
  /** The phone has taken the cloud's records before, and now has a change of its own waiting. */
  const pulledThenChanged = async () => {
    await pullChanges(db, cloud.link.read);
    cloud.requests.length = 0;
    await change();
  };

  beforeEach(async () => {
    db = nodeDb();
    await migrate(db);
    cloud = fakeCloud();
  });
  afterEach(() => db.close());

  it('reads nothing once the queue cannot go up', async () => {
    await change();
    cloud.cutSends('offline');

    expect(await syncOnce(db, cloud.link)).toEqual({ kind: 'offline' });
    // A phone that never pulled has nothing to compare with the cloud before it sends.
    expect(cloud.requests).toEqual(['send rooms']);
  });

  it('sends nothing when it cannot tell whether the cloud fell behind', async () => {
    await pulledThenChanged();
    cloud.cutReads('cloudDown');

    expect(await syncOnce(db, cloud.link)).toEqual({ kind: 'cloudDown' });
    expect(cloud.requests.filter((request) => request.startsWith('send'))).toEqual([]);
    expect(await countQueued(db)).toMatchObject({ pending: 1 });
  });

  it('asks the cloud only for its newest version before the queue goes up, one row a table', async () => {
    await pulledThenChanged();
    const asked = cloud.asked.length;

    await syncOnce(db, cloud.link);

    const firstSend = cloud.requests.indexOf('send rooms');
    const before = cloud.asked.slice(asked, asked + firstSend);
    expect(before.length).toBeGreaterThan(0);
    expect(before.every(({ columns, limit }) => columns.join() === 'version' && limit === 1)).toBe(true);
  });

  it('still sends the queue when a row of the cloud cannot be read', async () => {
    await pulledThenChanged();
    cloud.spoilRoom();

    expect(await syncOnce(db, cloud.link)).toMatchObject({ kind: 'invalid' });
    expect(cloud.requests).toContain('send rooms');
    expect(await countQueued(db)).toMatchObject({ pending: 0 });
  });

  it('is not done when the queue went up and the pull failed', async () => {
    await change();
    cloud.cutReads('signedOut');

    expect(await syncOnce(db, cloud.link)).toEqual({ kind: 'signedOut' });
    expect(await countQueued(db)).toMatchObject({ pending: 0 });
  });

  it('sends first and then reads everything on a full reload, telling how far the writing is', async () => {
    await pulledThenChanged();
    const applied: [number, number][] = [];

    const outcome = await syncOnce(db, cloud.link, {
      full: true,
      onApplied: (done, total) => applied.push([done, total]),
    });

    expect(outcome).toMatchObject({ kind: 'done', sent: 1 });
    expect(cloud.requests.slice(0, 2)).toEqual(['send rooms', 'read rooms after 0']);
    expect(applied).toEqual([
      [0, 1],
      [1, 1],
    ]);
  });
});
