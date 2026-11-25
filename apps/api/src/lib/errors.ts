/**
 * An expected failure with an HTTP status and an error code from `ErrorCodes`.
 * The central error handler in app.ts turns it into `{ error: { code, message } }`.
 *
 *   throw new AppError(409, ErrorCodes.SLOT_TAKEN, 'This time was just booked');
 */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
