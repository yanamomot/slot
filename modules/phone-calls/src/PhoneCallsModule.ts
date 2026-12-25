import { NativeModule, requireNativeModule } from 'expo';

import type {
  NativeCallLogRow,
  NativeCurrentCall,
  NativePickedPhone,
  PhoneCallsModuleEvents,
} from './PhoneCalls.types';

declare class PhoneCallsModule extends NativeModule<PhoneCallsModuleEvents> {
  /** Rejects with code ERR_NO_CALL_LOG_ACCESS without the call log permission. */
  readCallLog(sinceMs: number): Promise<NativeCallLogRow[]>;
  currentCall(): NativeCurrentCall | null;
  hasScreeningRole(): boolean;
  requestScreeningRole(): Promise<boolean>;
  /** Null when she backs out of the picker. */
  pickContactPhone(): Promise<NativePickedPhone | null>;
}

export default requireNativeModule<PhoneCallsModule>('PhoneCalls');
