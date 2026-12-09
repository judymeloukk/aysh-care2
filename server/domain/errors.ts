/**
 * Application errors. The central error handler (server/http/errors.ts) maps each one to an HTTP status,
 * so controllers never build error responses by hand (web capstone 2.2: centralised error handling).
 */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** Field -> message map, shown next to each field (NFR-022). HTTP 422. */
export class ValidationError extends AppError {
  constructor(public readonly errors: Record<string, string>) {
    super("Some fields need attention.", 422, "VALIDATION_FAILED", errors);
  }
}

export class NotFoundError extends AppError {
  constructor(what = "Resource") {
    super(`${what} not found.`, 404, "NOT_FOUND");
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = "Log in to continue.") {
    super(message, 401, "UNAUTHENTICATED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have access to this.") {
    super(message, 403, "FORBIDDEN");
  }
}

/** Wrong e-mail or password; never says which (FR-007). */
export class InvalidCredentials extends AppError {
  constructor() {
    super("The e-mail address or password is incorrect.", 401, "INVALID_CREDENTIALS");
  }
}

/** Credentials may be right, but the account is unverified, deactivated or locked (FR-008, FR-011). */
export class AccountUnavailable extends AppError {
  constructor(message: string) {
    super(message, 403, "ACCOUNT_UNAVAILABLE");
  }
}

export class TokenError extends AppError {
  constructor(message: string) {
    super(message, 400, "TOKEN_INVALID");
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code = "CONFLICT", details?: unknown) {
    super(message, 409, code, details);
  }
}

/** A requested quantity is above stock or BR-4 (FR-029). */
export class QuantityExceeded extends ConflictError {
  constructor(public readonly allowed: number, reason: string) {
    super(`You can order at most ${allowed} (${reason}).`, "QUANTITY_EXCEEDED", { allowed, reason });
  }
}

/** Cart lines that cannot be ordered right now (FR-038). */
export class ItemsUnavailable extends ConflictError {
  constructor(public readonly problems: Record<number, string>) {
    super("Some cart items cannot be ordered.", "ITEMS_UNAVAILABLE", problems);
  }
}

export class EmptyCart extends ConflictError {
  constructor() {
    super("Your cart is empty.", "EMPTY_CART");
  }
}

export class InsufficientStock extends ConflictError {
  constructor(productId: number, requested: number, available: number, name = "") {
    super(`Only ${available} of ${name || productId} available, ${requested} requested.`, "INSUFFICIENT_STOCK", {
      productId,
      requested,
      available,
    });
  }
}

/** FR-045: card declined, nothing created. HTTP 402. */
export class PaymentDeclined extends AppError {
  constructor(message = "Payment declined.") {
    super(message, 402, "PAYMENT_DECLINED");
  }
}

/** SM-01: a status change that the state machine does not allow (FR-056, FR-059, BR-2). */
export class InvalidTransition extends ConflictError {
  constructor(message: string) {
    super(message, "INVALID_TRANSITION");
  }
}
