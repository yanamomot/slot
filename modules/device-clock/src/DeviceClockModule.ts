import { NativeModule, requireNativeModule } from 'expo';

declare class DeviceClockModule extends NativeModule {
  /** Milliseconds since the phone started, its sleep included (Android's elapsedRealtime). */
  elapsedRealtimeMs(): number;
}

export default requireNativeModule<DeviceClockModule>('DeviceClock');
