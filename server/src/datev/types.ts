// Core abstractions for the DATEV interface. Everything the client depends on for
// I/O and time is injected (Transport, Clock) so the logic is fully unit-testable
// without a real network or real DATEV server.

export type HttpMethod = 'GET' | 'POST';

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

/** Performs one HTTP exchange. The real implementation (server/src/datev/transport.ts)
 *  carries the mTLS client certificate; tests pass a fake. */
export type Transport = (req: HttpRequest) => Promise<HttpResponse>;

/** Epoch milliseconds. Injected so token expiry/refresh is deterministic in tests. */
export type Clock = () => number;

/** Connection + credential configuration. Secrets stay server-side only. */
export interface DatevConfig {
  /** API base, e.g. https://api.datev.de/platform/v1 or a local DATEVconnect URL. */
  baseUrl: string;
  /** OAuth2 token endpoint. */
  tokenUrl: string;
  clientId: string;
  clientSecret: string;
  scopes?: string[];
  /** Paths to the mutual-TLS client certificate + key (PEM). Used by the real transport. */
  clientCertPath?: string;
  clientKeyPath?: string;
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

/** Raised on authentication/authorization failures (token endpoint or 401 responses). */
export class DatevAuthError extends DatevError {
  constructor(message: string, status?: number, body?: string) {
    super(message, status, body);
    this.name = 'DatevAuthError';
  }
}
