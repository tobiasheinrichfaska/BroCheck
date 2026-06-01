import { describe, it, expect } from 'vitest';
import { TokenManager } from '../src/datev/auth';
import { DatevAuthError, type DatevConfig } from '../src/datev/types';
import { makeClock, makeTransport } from './helpers';

const config: DatevConfig = {
  baseUrl: 'https://api.datev.de/v1',
  tokenUrl: 'https://api.datev.de/oauth/token',
  clientId: 'cid',
  clientSecret: 'secret',
  scopes: ['documents:read', 'clients:read'],
};

const tokenBody = (token: string, expiresIn = 3600) => ({
  status: 200,
  body: { access_token: token, token_type: 'Bearer', expires_in: expiresIn },
});

describe('TokenManager', () => {
  it('requests a token via client_credentials with the right body and headers', async () => {
    const ft = makeTransport([tokenBody('T1')]);
    const clock = makeClock();
    const tm = new TokenManager(config, ft.transport, clock.now);

    const token = await tm.getToken();
    expect(token.accessToken).toBe('T1');
    expect(token.tokenType).toBe('Bearer');
    expect(token.expiresAtEpochMs).toBe(clock.now() + 3600 * 1000);

    const req = ft.requests[0];
    expect(req.method).toBe('POST');
    expect(req.url).toBe(config.tokenUrl);
    expect(req.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    const params = new URLSearchParams(req.body);
    expect(params.get('grant_type')).toBe('client_credentials');
    expect(params.get('client_id')).toBe('cid');
    expect(params.get('client_secret')).toBe('secret');
    expect(params.get('scope')).toBe('documents:read clients:read');
  });

  it('caches the token and does not re-request while valid', async () => {
    const ft = makeTransport([tokenBody('T1')]);
    const clock = makeClock();
    const tm = new TokenManager(config, ft.transport, clock.now);

    await tm.getToken();
    clock.advance(10 * 60 * 1000); // 10 min, still valid
    const second = await tm.getToken();

    expect(second.accessToken).toBe('T1');
    expect(ft.count()).toBe(1); // only one token call
  });

  it('refreshes after expiry (accounting for skew)', async () => {
    const ft = makeTransport([tokenBody('T1', 3600), tokenBody('T2', 3600)]);
    const clock = makeClock();
    const tm = new TokenManager(config, ft.transport, clock.now, 60_000);

    const first = await tm.getToken();
    expect(first.accessToken).toBe('T1');

    // Advance to within the skew window before real expiry → should refresh.
    clock.advance(3600 * 1000 - 30_000);
    const second = await tm.getToken();

    expect(second.accessToken).toBe('T2');
    expect(ft.count()).toBe(2);
  });

  it('invalidate() forces a fresh fetch', async () => {
    const ft = makeTransport([tokenBody('T1'), tokenBody('T2')]);
    const clock = makeClock();
    const tm = new TokenManager(config, ft.transport, clock.now);

    await tm.getToken();
    tm.invalidate();
    const second = await tm.getToken();

    expect(second.accessToken).toBe('T2');
    expect(ft.count()).toBe(2);
  });

  it('omits scope when none configured', async () => {
    const ft = makeTransport([tokenBody('T1')]);
    const tm = new TokenManager({ ...config, scopes: [] }, ft.transport, makeClock().now);
    await tm.getToken();
    expect(new URLSearchParams(ft.requests[0].body).has('scope')).toBe(false);
  });

  it('throws DatevAuthError on a non-200 token response', async () => {
    const ft = makeTransport([{ status: 401, body: { error: 'invalid_client' } }]);
    const tm = new TokenManager(config, ft.transport, makeClock().now);
    await expect(tm.getToken()).rejects.toBeInstanceOf(DatevAuthError);
  });

  it('throws when the token response is malformed', async () => {
    const ft = makeTransport([{ status: 200, text: 'not json' }]);
    const tm = new TokenManager(config, ft.transport, makeClock().now);
    await expect(tm.getToken()).rejects.toThrow(/not valid JSON/);
  });

  it('throws when access_token is missing', async () => {
    const ft = makeTransport([{ status: 200, body: { expires_in: 10 } }]);
    const tm = new TokenManager(config, ft.transport, makeClock().now);
    await expect(tm.getToken()).rejects.toThrow(/missing access_token/);
  });

  it('defaults token_type to Bearer when absent', async () => {
    const ft = makeTransport([{ status: 200, body: { access_token: 'T1', expires_in: 60 } }]);
    const tm = new TokenManager(config, ft.transport, makeClock().now);
    expect((await tm.getToken()).tokenType).toBe('Bearer');
  });
});
