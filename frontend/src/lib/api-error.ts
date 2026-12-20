import { GENERIC_LOAD_ERROR } from "./ui-copy.ts";

export class ApiError extends Error {
  code: number;
  status: number;
  details?: unknown;

  constructor(message: string, code: number, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function getErrorMessage(error: unknown, fallback = GENERIC_LOAD_ERROR): string {
  if (error instanceof ApiError) {
    if (error.status >= 500) return fallback;
    const message = error.message.trim();
    return message || fallback;
  }
  return fallback;
}
