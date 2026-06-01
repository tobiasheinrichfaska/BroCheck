// Core abstractions for the DATEVconnect DMS interface. HTTP is injected (Transport)
// so the logic is unit-testable without a real network or a running DATEVconnect.
//
// DATEVconnect DMS uses HTTP Basic auth over a localhost endpoint (no OAuth2, no mTLS).
//
// ⚠️ PROJECT INVARIANT — DATEV is READ + APPEND-ONLY. Existing DATEV data must NEVER be
// changed or deleted; only reading and saving NEW files are permitted. This is enforced
// structurally: HttpMethod intentionally excludes PUT/PATCH/DELETE (destructive verbs are
// not even representable), endpoints declare an `effect` of 'read' | 'create' only, and
// the client guards every request (see DatevImmutableError).

export type HttpMethod = 'GET' | 'POST';

/** What an endpoint does to DATEV. There is deliberately no 'update' or 'delete'. */
export type EndpointEffect = 'read' | 'create';

export interface HttpRequest {
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body?: string;
}

export interface HttpResponse {
  status: number;
  headers: Record<string, string>;
  text: string;
}

/** Performs one HTTP exchange. The real implementation (transport.ts) talks to the
 *  local DATEVconnect endpoint; tests pass a fake. */
export type Transport = (req: HttpRequest) => Promise<HttpResponse>;

/** Connection + credential configuration. Credentials stay server-side only. */
export interface DatevConfig {
  /** DATEVconnect DMS base, e.g. https://localhost:58452/datev/api/dms/v2 */
  baseUrl: string;
  /** HTTP Basic auth user/password (UPN form, e.g. user@domain). Omitted for SSO,
   *  where the SSO transport authenticates as the current Windows user (Negotiate). */
  username?: string;
  password?: string;
  /** Accept DATEVconnect's self-signed localhost TLS certificate (dev/on-prem). */
  allowSelfSignedTls?: boolean;
}

export class DatevError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly body?: string,
  ) {
    super(message);
    this.name = 'DatevError';
  }
}

/** Raised on a 401 from DATEVconnect (bad/missing credentials). */
export class DatevAuthError extends DatevError {
  constructor(message: string, status?: number, body?: string) {
    super(message, status, body);
    this.name = 'DatevAuthError';
  }
}

/** Raised when code attempts an operation that would change or delete DATEV data —
 *  a violation of the read + append-only invariant. Should never occur at runtime;
 *  it is a tripwire guarding the policy. */
export class DatevImmutableError extends DatevError {
  constructor(message: string) {
    super(message);
    this.name = 'DatevImmutableError';
  }
}

/** Raised when DATEVconnect reports a missing license for the requested component
 *  (e.g. "DATEVconnect Dokumentenmanagement", product 63218). Authentication
 *  succeeded, but the feature is not licensed on the installation. */
export class DatevLicenseError extends DatevError {
  constructor(message: string, status?: number, body?: string) {
    super(message, status, body);
    this.name = 'DatevLicenseError';
  }
}
