/** A row of the phone's call log as the native module gives it. `type` is Android's CallLog.Calls.TYPE. */
export type NativeCallLogRow = {
  id: string;
  phone: string | null;
  type: number;
  atMs: number;
  contactName: string | null;
};

/** The call ringing or in progress, as the call screening service saw it. */
export type NativeCurrentCall = { phone: string; startedAtMs: number };

/** A number picked in Android's contact picker, with the contact's name. */
export type NativePickedPhone = { phone: string | null; name: string | null };

export type PhoneCallsModuleEvents = {
  onCall: (call: NativeCurrentCall) => void;
};
