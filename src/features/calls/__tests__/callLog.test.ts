import { describe, expect, it } from '@jest/globals';

import { callLogEntries } from '../callLog';

const at = Date.UTC(2026, 11, 15, 7, 52);

describe('callLogEntries', () => {
  it('maps Android call types and normalizes the number', () => {
    expect(
      callLogEntries([
        { id: '1', phone: '0999110001', type: 3, atMs: at, contactName: null },
        { id: '2', phone: '+380999110003', type: 1, atMs: at, contactName: 'Мельник Тарас' },
        { id: '3', phone: '380999110009', type: 2, atMs: at, contactName: null },
        { id: '4', phone: '0999110005', type: 5, atMs: at, contactName: null },
      ]),
    ).toEqual([
      { id: '1', phoneE164: '+380999110001', kind: 'missed', at: '2026-12-15T09:52:00+02:00', contactName: null },
      {
        id: '2',
        phoneE164: '+380999110003',
        kind: 'incoming',
        at: '2026-12-15T09:52:00+02:00',
        contactName: 'Мельник Тарас',
      },
      { id: '3', phoneE164: '+380999110009', kind: 'outgoing', at: '2026-12-15T09:52:00+02:00', contactName: null },
      { id: '4', phoneE164: '+380999110005', kind: 'missed', at: '2026-12-15T09:52:00+02:00', contactName: null },
    ]);
  });

  it('reads an empty name as a number not in the contacts', () => {
    expect(
      callLogEntries([{ id: '1', phone: '0999110001', type: 3, atMs: at, contactName: '' }]).map(
        ({ contactName }) => contactName,
      ),
    ).toEqual([null]);
  });

  it('leaves out hidden numbers, voicemail and blocked calls', () => {
    expect(
      callLogEntries([
        { id: '1', phone: null, type: 1, atMs: at, contactName: null },
        { id: '2', phone: '', type: 1, atMs: at, contactName: null },
        { id: '3', phone: '0999110001', type: 4, atMs: at, contactName: null },
        { id: '4', phone: '0999110001', type: 6, atMs: at, contactName: null },
      ]),
    ).toEqual([]);
  });
});
