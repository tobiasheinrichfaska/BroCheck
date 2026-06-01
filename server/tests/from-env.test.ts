import { describe, it, expect } from 'vitest';
import {
  datevClientFromEnv,
  isLoopbackHost,
  resolveAllowSelfSigned,
  resolveAuthMode,
} from '../src/datev/from-env';

const LOCAL = 'https://localhost:58452/datev/api/dms/v2';
const LAN = 'https://10.11.100.21:58452/datev/api/dms/v2';

describe('isLoopbackHost', () => {
  it('detects loopback hosts', () => {
    expect(isLoopbackHost(LOCAL)).toBe(true);
    expect(isLoopbackHost('http://127.0.0.1:58454/x')).toBe(true);
    expect(isLoopbackHost('https://[::1]:58452/x')).toBe(true);
  });
  it('treats LAN/remote hosts as non-loopback', () => {
    expect(isLoopbackHost(LAN)).toBe(false);
    expect(isLoopbackHost('https://datev-server.local:58452/x')).toBe(false);
  });
  it('is false for a malformed URL', () => {
    expect(isLoopbackHost('not a url')).toBe(false);
  });
});

describe('resolveAuthMode', () => {
  it('honors an explicit override', () => {
    expect(resolveAuthMode('sso', 'user')).toBe('sso');
    expect(resolveAuthMode('basic', undefined)).toBe('basic');
  });
  it('infers basic when a user is present, sso otherwise', () => {
    expect(resolveAuthMode(undefined, 'user@d')).toBe('basic');
    expect(resolveAuthMode(undefined, undefined)).toBe('sso');
  });
});

describe('resolveAllowSelfSigned', () => {
  it('honors explicit true/false', () => {
    expect(resolveAllowSelfSigned('true', LAN)).toBe(true);
    expect(resolveAllowSelfSigned('false', LOCAL)).toBe(false);
  });
  it('defaults to trust only for loopback', () => {
    expect(resolveAllowSelfSigned(undefined, LOCAL)).toBe(true);
    expect(resolveAllowSelfSigned(undefined, LAN)).toBe(false);
  });
});

describe('datevClientFromEnv smart defaults', () => {
  it('bare localhost base ⇒ SSO + self-signed trusted', () => {
    const r = datevClientFromEnv({ DATEV_BASE_URL: LOCAL });
    expect(r.mode).toBe('sso');
    expect(r.allowSelfSignedTls).toBe(true);
    expect(r.client).not.toBeNull();
  });

  it('credentials present ⇒ basic', () => {
    const r = datevClientFromEnv({ DATEV_BASE_URL: LOCAL, DATEV_USER: 'u@d', DATEV_PASSWORD: 'p' });
    expect(r.mode).toBe('basic');
    expect(r.client).not.toBeNull();
  });

  it('LAN host stays strict TLS unless explicitly relaxed', () => {
    expect(datevClientFromEnv({ DATEV_BASE_URL: LAN }).allowSelfSignedTls).toBe(false);
    expect(datevClientFromEnv({ DATEV_BASE_URL: LAN, DATEV_ALLOW_SELF_SIGNED: 'true' }).allowSelfSignedTls).toBe(true);
  });

  it('DATEV_AUTH=basic without creds ⇒ not configured (clear reason)', () => {
    const r = datevClientFromEnv({ DATEV_BASE_URL: LOCAL, DATEV_AUTH: 'basic' });
    expect(r.client).toBeNull();
    expect(r.reason).toMatch(/DATEV_USER/);
  });

  it('no base URL ⇒ not configured', () => {
    expect(datevClientFromEnv({}).client).toBeNull();
  });
});
