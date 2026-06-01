import { describe, it, expect } from 'vitest';
import { DatevClient } from '../src/datev/client';
import { DatevAuthError, DatevError, type DatevConfig, type HttpRequest } from '../src/datev/types';
import { makeClock, makeTransport } from './helpers';

const config: DatevConfig = {
  baseUrl: 'https://api.datev.de/v1',
  tokenUrl: 'https://api.datev.de/oauth/token',
  clientId: 'cid',
  clientSecret: 'secret',
};

const TOKEN = { status: 200, body: { access_token: 'T1', token_type: 'Bearer', expires_in: 3600 } };

/** Route by URL: token endpoint vs. API endpoints. Lets each test focus on the API call. */
function router(handlers: { token?: () => unknown; api: (req: HttpRequest) => { status: number; body?: unknown } }) {
  return (req: HttpRequest) => {
    if (req.url === config.tokenUrl) {
      return { status: 200, body: handlers.token?.() ?? TOKEN.body };
    }
    return handlers.api(req);
  };
}

describe('DatevClient.listDocuments', () => {
  it('sends a bearer token and maps the response array', async () => {
    const ft = makeTransport(
      router({
        api: () => ({
          status: 200,
          body: [
            { id: 1, name: 'a.pdf', mime_type: 'application/pdf', size: 10, created_at: '2026-01-01T00:00:00Z', folder_id: 'F1' },
            { id: 2, name: 'b.pdf', size: 20, created_at: '2026-01-02T00:00:00Z', folder_id: 'F1' },
          ],
        }),
      }),
    );
    const client = new DatevClient(config, { transport: ft.transport, clock: makeClock().now });

    const docs = await client.listDocuments('F1');

    expect(docs).toEqual([
      { id: '1', name: 'a.pdf', mimeType: 'application/pdf', sizeBytes: 10, createdAt: '2026-01-01T00:00:00Z', folderId: 'F1' },
      { id: '2', name: 'b.pdf', mimeType: 'application/octet-stream', sizeBytes: 20, createdAt: '2026-01-02T00:00:00Z', folderId: 'F1' },
    ]);

    const apiReq = ft.requests.find((r) => r.url.includes('/documents'))!;
    expect(apiReq.method).toBe('GET');
    expect(apiReq.url).toBe('https://api.datev.de/v1/folders/F1/documents');
    expect(apiReq.headers.Authorization).toBe('Bearer T1');
    expect(apiReq.headers.Accept).toBe('application/json');
  });

  it('reuses the token across multiple calls (token endpoint hit once)', async () => {
    const ft = makeTransport(router({ api: () => ({ status: 200, body: [] }) }));
    const client = new DatevClient(config, { transport: ft.transport, clock: makeClock().now });

    await client.listDocuments('F1');
    await client.listDocuments('F2');

    const tokenCalls = ft.requests.filter((r) => r.url === config.tokenUrl);
    expect(tokenCalls).toHaveLength(1);
  });
});

describe('DatevClient endpoints', () => {
  it('listMandanten hits /clients and maps numbers', async () => {
    const ft = makeTransport(
      router({ api: () => ({ status: 200, body: [{ id: 'M1', name: 'Acme', consultant_number: 12345, client_number: 678 }] }) }),
    );
    const client = new DatevClient(config, { transport: ft.transport, clock: makeClock().now });
    const m = await client.listMandanten();
    expect(m).toEqual([{ id: 'M1', name: 'Acme', consultantNumber: '12345', clientNumber: '678' }]);
    expect(ft.requests.at(-1)!.url).toBe('https://api.datev.de/v1/clients');
  });

  it('listFolders hits /clients/:mandantId/folders', async () => {
    const ft = makeTransport(router({ api: () => ({ status: 200, body: [] }) }));
    const client = new DatevClient(config, { transport: ft.transport, clock: makeClock().now });
    await client.listFolders('M1');
    expect(ft.requests.at(-1)!.url).toBe('https://api.datev.de/v1/clients/M1/folders');
  });

  it('getDocument hits /documents/:id and maps a single object', async () => {
    const ft = makeTransport(
      router({ api: () => ({ status: 200, body: { id: 'D9', name: 'x.pdf', mime_type: 'application/pdf', size: 5, created_at: '2026-03-03T00:00:00Z', folder_id: 'F1' } }) }),
    );
    const client = new DatevClient(config, { transport: ft.transport, clock: makeClock().now });
    const doc = await client.getDocument('D9');
    expect(doc.id).toBe('D9');
    expect(ft.requests.at(-1)!.url).toBe('https://api.datev.de/v1/documents/D9');
  });
});

describe('DatevClient error handling', () => {
  it('throws DatevAuthError and invalidates the token on 401', async () => {
    let tokenCalls = 0;
    const ft = makeTransport((req) => {
      if (req.url === config.tokenUrl) {
        tokenCalls += 1;
        return { status: 200, body: { access_token: `T${tokenCalls}`, expires_in: 3600 } };
      }
      return { status: 401, body: { error: 'unauthorized' } };
    });
    const client = new DatevClient(config, { transport: ft.transport, clock: makeClock().now });

    await expect(client.listDocuments('F1')).rejects.toBeInstanceOf(DatevAuthError);
    // Next call must re-authenticate because the 401 invalidated the cached token.
    await expect(client.listDocuments('F1')).rejects.toBeInstanceOf(DatevAuthError);
    expect(tokenCalls).toBe(2);
  });

  it('throws DatevError with status on a 500', async () => {
    const ft = makeTransport(router({ api: () => ({ status: 500, body: { error: 'boom' } }) }));
    const client = new DatevClient(config, { transport: ft.transport, clock: makeClock().now });
    await expect(client.listDocuments('F1')).rejects.toMatchObject({ name: 'DatevError', status: 500 });
  });

  it('throws DatevError on invalid JSON from a 200 response', async () => {
    const ft = makeTransport((req) =>
      req.url === config.tokenUrl
        ? { status: 200, body: { access_token: 'T1', expires_in: 3600 } }
        : { status: 200, text: '<<not json>>' },
    );
    const client = new DatevClient(config, { transport: ft.transport, clock: makeClock().now });
    await expect(client.listDocuments('F1')).rejects.toThrow(/Invalid JSON/);
  });

  it('surfaces a required-field mapping error as DatevError', async () => {
    const ft = makeTransport(router({ api: () => ({ status: 200, body: [{ name: 'no-id.pdf' }] }) }));
    const client = new DatevClient(config, { transport: ft.transport, clock: makeClock().now });
    await expect(client.listDocuments('F1')).rejects.toBeInstanceOf(DatevError);
  });
});
