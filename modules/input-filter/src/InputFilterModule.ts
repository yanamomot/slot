import { NativeModule, requireNativeModule } from 'expo';

declare class InputFilterModule extends NativeModule {
  /** Makes the text input with this tag drop a typed character that is not in `allowed`, before it is
   * drawn. Rejects with ERR_NO_INPUT when the tag is not a text input. */
  allowOnly(viewTag: number, allowed: string): Promise<void>;
}

export default requireNativeModule<InputFilterModule>('InputFilter');
