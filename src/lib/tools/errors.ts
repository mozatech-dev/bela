/**
 * BELA — error terstruktur untuk tool layer.
 * Tidak pernah menelan error: kode + pesan jujur untuk UI/audit.
 */

export type ToolErrorCode =
  | "invalid_input"
  | "unavailable"
  | "rate_limited"
  | "not_configured"
  | "approval_required"
  | "hash_mismatch"
  | "delivery_failed";

export interface ToolErrorShape {
  code: ToolErrorCode;
  message: string;
  retryable: boolean;
  details?: Record<string, unknown>;
}

export class ToolError extends Error {
  readonly code: ToolErrorCode;
  readonly retryable: boolean;
  readonly details?: Record<string, unknown>;

  constructor(
    code: ToolErrorCode,
    message: string,
    options: { retryable?: boolean; details?: Record<string, unknown>; cause?: unknown } = {},
  ) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = "ToolError";
    this.code = code;
    this.retryable = options.retryable ?? defaultRetryable(code);
    this.details = options.details;
  }

  toShape(): ToolErrorShape {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      ...(this.details ? { details: this.details } : {}),
    };
  }
}

function defaultRetryable(code: ToolErrorCode): boolean {
  switch (code) {
    case "unavailable":
    case "rate_limited":
    case "delivery_failed":
      return true;
    default:
      return false;
  }
}

export function toolError(
  code: ToolErrorCode,
  message: string,
  options?: { retryable?: boolean; details?: Record<string, unknown>; cause?: unknown },
): ToolError {
  return new ToolError(code, message, options);
}

export function isToolError(value: unknown): value is ToolError {
  return value instanceof ToolError;
}

export function toToolError(value: unknown): ToolError {
  if (value instanceof ToolError) return value;
  const message = value instanceof Error ? value.message : String(value);
  return new ToolError("unavailable", message || "Terjadi kesalahan pada tool.", {
    cause: value,
  });
}

export function errorShape(value: unknown): ToolErrorShape {
  return toToolError(value).toShape();
}
