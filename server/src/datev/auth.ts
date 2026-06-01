// DATEVconnect DMS authentication: HTTP Basic. No tokens, no expiry — just an
// Authorization header built from the configured credentials.

import type { DatevConfig } from './types';

/** Build the `Authorization: Basic <base64(user:pass)>` header value. */
export function basicAuthHeader(username: string, password: string): string {
  const encoded = Buffer.from(`${username}:${password}`, 'utf8').toString('base64');
  return `Basic ${encoded}`;
}

/** Convenience: header value from a config. Requires Basic credentials. */
export function authHeaderFor(config: DatevConfig): string {
  if (!config.username || !config.password) {
    throw new Error('authHeaderFor requires username and password');
  }
  return basicAuthHeader(config.username, config.password);
}
