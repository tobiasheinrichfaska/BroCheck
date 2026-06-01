import { describe, it, expect } from 'vitest';
import { parseCurlResponse } from '../src/datev/sso-transport';

describe('parseCurlResponse', () => {
  it('parses a simple response (status, headers, body)', () => {
    const raw = 'HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n{"ok":true}';
    const res = parseCurlResponse(raw);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/json');
    expect(res.text).toBe('{"ok":true}');
  });

  it('keeps the FINAL block across a Negotiate 401→200 handshake', () => {
    const raw =
      'HTTP/1.1 401 Unauthorized\r\nWWW-Authenticate: Negotiate\r\n\r\n' +
      'HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n{"data":1}';
    const res = parseCurlResponse(raw);
    expect(res.status).toBe(200);
    expect(res.headers['www-authenticate']).toBeUndefined(); // from the discarded 401 block
    expect(res.text).toBe('{"data":1}');
  });

  it('handles a 100 Continue preamble', () => {
    const raw = 'HTTP/1.1 100 Continue\r\n\r\nHTTP/1.1 204 No Content\r\n\r\n';
    const res = parseCurlResponse(raw);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
  });

  it('lowercases header names and preserves a JSON body with blank lines', () => {
    const raw = 'HTTP/1.1 200 OK\r\nX-Thing: A\r\n\r\nline1\n\nline2';
    const res = parseCurlResponse(raw);
    expect(res.headers['x-thing']).toBe('A');
    expect(res.text).toBe('line1\n\nline2');
  });
});
