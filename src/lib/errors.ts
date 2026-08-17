export class AppError extends Error {
  constructor(
    message: string,
    public code:
      | "UNAUTHORIZED"
      | "NOT_FOUND"
      | "INSUFFICIENT_CREDITS"
      | "PROVIDER_FAILURE"
      | "TIMEOUT"
      | "RATE_LIMIT"
      | "INVALID_PROMPT"
      | "INVALID_ASSET"
      | "RENDER_FAILURE"
      | "VALIDATION",
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function errorPayload(error: unknown) {
  if (error instanceof AppError) {
    return { error: error.message, code: error.code, details: error.details };
  }
  return { error: error instanceof Error ? error.message : "Unexpected error", code: "PROVIDER_FAILURE" };
}
