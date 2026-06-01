import { describe, it, expect } from 'vitest';
import {
  hostsForIpv4,
  isDatevConnectInfoResponse,
  licensedFromResponse,
} from '../src/datev/discovery';
import type { HttpResponse } from '../src/datev/types';

const res = (over: Partial<HttpResponse>): HttpResponse => ({ status: 200, headers: {}, text: '', ...over });

describe('hostsForIpv4', () => {
  it('enumerates the /24 excluding network, broadcast, and self', () => {
    const hosts = hostsForIpv4('10.11.100.239');
    expect(hosts).toHaveLength(253); // 1..254 minus self (.239)
    expect(hosts).toContain('10.11.100.21');
    expect(hosts).not.toContain('10.11.100.239'); // self
    expect(hosts).not.toContain('10.11.100.0');
    expect(hosts).not.toContain('10.11.100.255');
  });

  it('returns nothing for a malformed address', () => {
    expect(hostsForIpv4('nope')).toEqual([]);
  });
});

describe('isDatevConnectInfoResponse (fingerprint)', () => {
  it('recognizes the 401 Negotiate/NTLM/Basic challenge', () => {
    expect(isDatevConnectInfoResponse(res({ status: 401, headers: { 'www-authenticate': 'Negotiate' } }))).toBe(true);
  });

  it('recognizes the DMS error envelope', () => {
    expect(isDatevConnectInfoResponse(res({ status: 200, text: '{"error_description":"No License","request_id":"x"}' }))).toBe(true);
  });

  it('recognizes a real /info payload', () => {
    expect(isDatevConnectInfoResponse(res({ status: 200, text: '{"environment":"PROD","versions":[]}' }))).toBe(true);
  });

  it('rejects an unrelated server', () => {
    expect(isDatevConnectInfoResponse(res({ status: 200, text: '<html>nginx</html>' }))).toBe(false);
    expect(isDatevConnectInfoResponse(res({ status: 401, headers: { 'www-authenticate': 'Bearer' } }))).toBe(false);
  });
});

describe('licensedFromResponse', () => {
  it('flags a 200 license envelope as unlicensed', () => {
    expect(licensedFromResponse(res({ status: 200, text: '{"error_description":"... product 63218 ..."}' }))).toBe(false);
  });
  it('treats a clean 200 info as licensed', () => {
    expect(licensedFromResponse(res({ status: 200, text: '{"environment":"PROD"}' }))).toBe(true);
  });
  it('returns null for a 401 (cannot tell yet)', () => {
    expect(licensedFromResponse(res({ status: 401 }))).toBeNull();
  });
});
