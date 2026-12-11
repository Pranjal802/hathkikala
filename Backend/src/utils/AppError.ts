export class AppError extends Error {
  statusCode: number;
  code: string | undefined;
  meta: Record<string, unknown> | undefined;

  constructor(
    message: string,
    statusCode: number,
    code?: string,
    meta?: Record<string, unknown>
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.meta = meta;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}