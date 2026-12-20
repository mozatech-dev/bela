/**
 * BELA — error domain orkestrator/API dengan kode dan HTTP status konsisten.
 */

export type DomainErrorCode =
  | "VALIDATION_ERROR"
  | "CONSENT_REQUIRED"
  | "SESSION_INVALID"
  | "APPROVAL_REQUIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INCIDENT_EXPIRED"
  | "ILLEGAL_TRANSITION"
  | "GATE1_NOT_PASSED"
  | "APPROVAL_LOCKED"
  | "HASH_MISMATCH"
  | "UPLOAD_LIMIT_REACHED"
  | "UPLOAD_TOO_LARGE"
  | "UNSUPPORTED_FILE_TYPE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "SMTP_FAILED"
  | "INTERNAL_ERROR";

const HTTP_STATUS: Record<DomainErrorCode, number> = {
  VALIDATION_ERROR: 400,
  CONSENT_REQUIRED: 400,
  SESSION_INVALID: 401,
  APPROVAL_REQUIRED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INCIDENT_EXPIRED: 410,
  ILLEGAL_TRANSITION: 409,
  GATE1_NOT_PASSED: 409,
  APPROVAL_LOCKED: 409,
  HASH_MISMATCH: 409,
  UPLOAD_LIMIT_REACHED: 409,
  UPLOAD_TOO_LARGE: 413,
  UNSUPPORTED_FILE_TYPE: 415,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  SMTP_FAILED: 502,
  INTERNAL_ERROR: 500,
};

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly httpStatus: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: DomainErrorCode,
    message: string,
    options: { httpStatus?: number; details?: Record<string, unknown>; cause?: unknown } = {},
  ) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = "DomainError";
    this.code = code;
    this.httpStatus = options.httpStatus ?? HTTP_STATUS[code];
    this.details = options.details;
  }
}

export function httpStatusForDomainCode(code: DomainErrorCode): number {
  return HTTP_STATUS[code];
}

export function isDomainError(value: unknown): value is DomainError {
  return value instanceof DomainError;
}
