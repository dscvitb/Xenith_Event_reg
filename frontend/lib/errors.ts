/**
 * Error codes shared by the real API and the mock backend.
 * Pages should branch on `err.code`, never on the message text.
 */
export const ErrorCode = {
  NETWORK: "NETWORK_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION: "VALIDATION_ERROR",
  INVALID_DOMAIN: "INVALID_DOMAIN",
  REGISTRATION_CLOSED: "REGISTRATION_CLOSED",
  ALREADY_REGISTERED: "ALREADY_REGISTERED",
  NOT_APPROVED: "NOT_APPROVED",
  INVALID_QR: "INVALID_QR",
  ALREADY_CHECKED_IN: "ALREADY_CHECKED_IN",
  INVALID_STATE: "INVALID_STATE",
  UPLOAD_FAILED: "UPLOAD_FAILED",
  UNKNOWN: "UNKNOWN_ERROR",
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | string;
  readonly details?: unknown;

  constructor(status: number, code: ErrorCode | string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  is(code: ErrorCode): boolean {
    return this.code === code;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

const DEFAULT_MESSAGES: Record<string, string> = {
  [ErrorCode.NETWORK]: "Can't reach the server. Check your connection and try again.",
  [ErrorCode.UNAUTHORIZED]: "Your session has expired. Please sign in again.",
  [ErrorCode.FORBIDDEN]: "You don't have access to this.",
  [ErrorCode.NOT_FOUND]: "Not found.",
  [ErrorCode.INVALID_DOMAIN]: "Please sign in with your college Google account.",
  [ErrorCode.REGISTRATION_CLOSED]: "Registration is closed.",
  [ErrorCode.ALREADY_REGISTERED]: "You have already registered for this event.",
  [ErrorCode.INVALID_QR]: "Invalid QR code.",
  [ErrorCode.ALREADY_CHECKED_IN]: "Already checked in.",
  [ErrorCode.NOT_APPROVED]: "This registration is not approved.",
};

/** Human-readable message for any thrown value. */
export function getErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message || DEFAULT_MESSAGES[err.code] || "Something went wrong.";
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return "Something went wrong.";
}

/** Maps HTTP status to a code when the backend doesn't send one. */
export function codeForStatus(status: number): ErrorCode {
  switch (status) {
    case 400:
    case 422:
      return ErrorCode.VALIDATION;
    case 401:
      return ErrorCode.UNAUTHORIZED;
    case 403:
      return ErrorCode.FORBIDDEN;
    case 404:
      return ErrorCode.NOT_FOUND;
    case 409:
      return ErrorCode.INVALID_STATE;
    default:
      return ErrorCode.UNKNOWN;
  }
}

export function defaultMessageFor(code: string): string {
  return DEFAULT_MESSAGES[code] ?? "Something went wrong.";
}
