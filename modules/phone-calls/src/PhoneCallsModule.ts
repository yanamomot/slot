import { NativeModule, requireNativeModule } from 'expo';

import type {
  NativeCallLogRow,
  NativeCurrentCall,
  NativePickedPhone,
  PhoneCallsModuleEvents,
} from './PhoneCalls.types';

declare class PhoneCallsModule extends NativeModule<PhoneCallsModuleEvents> {
  /** Rejects with ERR_NO_CALL_LOG_ACCESS without the call log permission, ERR_CALL_LOG_UNREADABLE when the phone gives no log. */
  readCallLog(sinceMs: number): Promise<NativeCallLogRow[]>;
  currentCall(): Promise<NativeCurrentCall | null>;
  hasScreeningRole(): boolean;
  /** Rejects with ERR_NO_SCREEN when the phone has no screen to ask on. */
  requestScreeningRole(): Promise<boolean>;
  /** Null when she backs out of the picker; rejects with ERR_NO_SCREEN when the phone has no picker. */
  pickContactPhone(): Promise<NativePickedPhone | null>;
}

export default requireNativeModule<PhoneCallsModule>('PhoneCalls');
