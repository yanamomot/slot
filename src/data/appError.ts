// An error the app throws itself where the data is not what it must be. Its `code` is safe to log and to
// put into the report to Yana; its message may quote a record, so it stays on the phone (docs: code,
// the error log). `reportError` logs the code in place of the plain name "Error".

export type AppErrorCode =
  /** A row of the phone's database holds a value the app never writes. */
  | 'bad-local-row'
  /** The outbox names a row the phone's database does not have. */
  | 'queued-row-missing'
  /** The cloud answered with something other than what was asked for. */
  | 'cloud-answer-unexpected'
  /** A setting the cloud sent cannot be used. */
  | 'bad-setting';

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'AppError';
    this.code = code;
  }
}
