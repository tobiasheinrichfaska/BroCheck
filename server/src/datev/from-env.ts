// Build a DatevClient from environment variables, choosing the auth mode:
//   DATEV_AUTH=sso  → Windows SSO (Negotiate) as the current user; needs only DATEV_BASE_URL.
//   (default)       → HTTP Basic; needs DATEV_BASE_URL + DATEV_USER + DATEV_PASSWORD (UPN).
// Shared by the server launcher and the datev:check smoke test.

import { DatevClient } from './client';
import { createNodeTransport } from './transport';
import { createCurlSsoTransport } from './sso-transport';
import type { DatevConfig } from './types';

export type DatevAuthMode = 'sso' | 'basic';

export interface DatevEnvResult {
  client: DatevClient | null;
  mode: DatevAuthMode | null;
  baseUrl?: string;
  /** Why the client is null, for diagnostics. */
  reason?: string;
}

export function datevClientFromEnv(env: NodeJS.ProcessEnv = process.env): DatevEnvResult {
  const { DATEV_BASE_URL, DATEV_USER, DATEV_PASSWORD, DATEV_ALLOW_SELF_SIGNED, DATEV_AUTH } = env;
  if (!DATEV_BASE_URL) return { client: null, mode: null, reason: 'DATEV_BASE_URL not set' };
  const allowSelfSignedTls = DATEV_ALLOW_SELF_SIGNED === 'true';

  if (DATEV_AUTH === 'sso') {
    const config: DatevConfig = { baseUrl: DATEV_BASE_URL, allowSelfSignedTls };
    return {
      client: new DatevClient(config, { transport: createCurlSsoTransport(config) }),
      mode: 'sso',
      baseUrl: DATEV_BASE_URL,
    };
  }

  if (!DATEV_USER || !DATEV_PASSWORD) {
    return { client: null, mode: null, reason: 'DATEV_USER/DATEV_PASSWORD not set (or use DATEV_AUTH=sso)' };
  }
  const config: DatevConfig = {
    baseUrl: DATEV_BASE_URL,
    username: DATEV_USER,
    password: DATEV_PASSWORD,
    allowSelfSignedTls,
  };
  return {
    client: new DatevClient(config, { transport: createNodeTransport(config) }),
    mode: 'basic',
    baseUrl: DATEV_BASE_URL,
  };
}
