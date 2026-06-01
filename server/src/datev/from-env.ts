// Build a DatevClient from environment variables with smart defaults:
//
//   Auth   — explicit DATEV_AUTH=sso|basic wins; otherwise infer: credentials present
//            (DATEV_USER) ⇒ basic, none ⇒ sso (passwordless Windows user).
//   TLS    — explicit DATEV_ALLOW_SELF_SIGNED=true|false wins; otherwise trust the cert
//            only for a loopback host (localhost/127.0.0.1/::1), strict for real hosts.
//
// So a bare DATEV_BASE_URL=https://localhost:58452/datev/api/dms/v2 "just works" (SSO +
// self-signed trusted), while any LAN host stays strict unless explicitly relaxed.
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
  /** Whether the self-signed cert is trusted, for diagnostics. */
  allowSelfSignedTls?: boolean;
  /** Why the client is null, for diagnostics. */
  reason?: string;
}

/** True for loopback hosts, where DATEVconnect's self-signed cert is expected. Pure. */
export function isLoopbackHost(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl).hostname.replace(/^\[|\]$/g, '');
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return false;
  }
}

/** Resolve the auth mode: explicit override, else infer from whether creds are present. Pure. */
export function resolveAuthMode(datevAuth: string | undefined, user: string | undefined): DatevAuthMode {
  if (datevAuth === 'sso') return 'sso';
  if (datevAuth === 'basic') return 'basic';
  return user ? 'basic' : 'sso';
}

/** Resolve TLS trust: explicit override, else trust only loopback. Pure. */
export function resolveAllowSelfSigned(envValue: string | undefined, baseUrl: string): boolean {
  if (envValue === 'true') return true;
  if (envValue === 'false') return false;
  return isLoopbackHost(baseUrl);
}

export function datevClientFromEnv(env: NodeJS.ProcessEnv = process.env): DatevEnvResult {
  const { DATEV_BASE_URL, DATEV_USER, DATEV_PASSWORD, DATEV_ALLOW_SELF_SIGNED, DATEV_AUTH } = env;
  if (!DATEV_BASE_URL) return { client: null, mode: null, reason: 'DATEV_BASE_URL not set' };

  const allowSelfSignedTls = resolveAllowSelfSigned(DATEV_ALLOW_SELF_SIGNED, DATEV_BASE_URL);
  const mode = resolveAuthMode(DATEV_AUTH, DATEV_USER);

  if (mode === 'sso') {
    const config: DatevConfig = { baseUrl: DATEV_BASE_URL, allowSelfSignedTls };
    return {
      client: new DatevClient(config, { transport: createCurlSsoTransport(config) }),
      mode: 'sso',
      baseUrl: DATEV_BASE_URL,
      allowSelfSignedTls,
    };
  }

  if (!DATEV_USER || !DATEV_PASSWORD) {
    return {
      client: null,
      mode: null,
      reason: 'Basic auth needs DATEV_USER + DATEV_PASSWORD (or set DATEV_AUTH=sso)',
    };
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
    allowSelfSignedTls,
  };
}
