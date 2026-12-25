import type { NativeCallLogRow } from '../../../modules/phone-calls/src/PhoneCalls.types';

import type { CallKind, CallLogEntry } from '@/data/types';
import { clinicIso } from '@/format/date';
import { checkPhone } from '@/format/phone';

// Android's call types (CallLog.Calls.TYPE) the app shows. Voicemail and blocked calls are not shown:
// there was no talk to book from.
const KINDS: Readonly<Record<number, CallKind>> = {
  1: 'incoming',
  2: 'outgoing',
  3: 'missed',
  5: 'missed', // rejected: for her it is a call she did not take
  7: 'incoming', // answered on another device
};

/** The rows of the phone's call log as "Останні дзвінки" shows them (3.1). A hidden or unreadable
 * number cannot be booked or called back, so it is left out. Android keeps an empty name for a number
 * not in the contacts. */
export const callLogEntries = (rows: readonly NativeCallLogRow[]): CallLogEntry[] =>
  rows.flatMap(({ id, phone, type, atMs, contactName }) => {
    const kind = KINDS[type];
    const checked = phone === null ? null : checkPhone(phone);
    if (kind === undefined || checked === null || !checked.ok) return [];
    return [
      { id, phoneE164: checked.e164, kind, at: clinicIso(new Date(atMs)), contactName: contactName?.trim() || null },
    ];
  });
