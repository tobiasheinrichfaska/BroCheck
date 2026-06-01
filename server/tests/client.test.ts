import { describe, it, expect } from 'vitest';
import { DatevClient } from '../src/datev/client';
import { DatevAuthError, DatevError, DatevLicenseError, type DatevConfig } from '../src/datev/types';
import { makeTransport } from './helpers';

const config: DatevConfig = {
  baseUrl: 'https://localhost:58452/datev/api/dms/v2',
  username: 'user',
  password: 'pass',
};
const EXPECTED_AUTH = 'Basic dXNlcjpwYXNz'; // base64("user:pass")

const docRaw = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  description: `doc ${id}`,
  extension: 'pdf',
  create_date_time: '2026-01-01T00:00:00Z',
  folder: { id: 10, name: 'Steuern' },
  ...over,
});

describe('DatevClient.listDocuments', () => {
  it('sends Basic auth + Accept to the right URL and maps the array', async () => {
    const ft = makeTransport([{ status: 200, body: [docRaw('A'), docRaw('B')] }]);
    const client = new DatevClient(config, { transport: ft.transport });

    const docs = await client.listDocuments();

    expect(docs).toHaveLength(2);
    expect(docs[0]).toMatchObject({ id: 'A', description: 'doc A', folderId: 10, folderName: 'Steuern' });
    const req = ft.requests[0];
    expect(req.method).toBe('GET');
    expect(req.url).toBe('https://localhost:58452/datev/api/dms/v2/documents');
    expect(req.headers.Authorization).toBe(EXPECTED_AUTH);
    expect(req.headers.Accept).toBe('application/json');
  });

  it('passes filter/top/skip as query params', async () => {
    const ft = makeTransport([{ status: 200, body: [] }]);
    const client = new DatevClient(config, { transport: ft.transport });
    await client.listDocuments({ filter: "year eq '2026'", top: 20, skip: 5 });
    const url = ft.requests[0].url;
    expect(url).toContain('/documents?');
    expect(url).toContain('top=20');
    expect(url).toContain('skip=5');
    expect(url).toContain("filter=year%20eq%20'2026'");
  });
});

describe('DatevClient other endpoints', () => {
  it('getDocument hits /documents/:id and maps one object', async () => {
    const ft = makeTransport([{ status: 200, body: docRaw('D9') }]);
    const client = new DatevClient(config, { transport: ft.transport });
    const doc = await client.getDocument('D9');
    expect(doc.id).toBe('D9');
    expect(ft.requests[0].url).toBe('https://localhost:58452/datev/api/dms/v2/documents/D9');
  });

  it('listDomains maps the domain tree and forwards a filter', async () => {
    const ft = makeTransport([
      { status: 200, body: [{ id: 1, name: 'Bestand', folders: [{ id: 10, name: 'F', registers: [{ id: 100, name: 'R' }] }] }] },
    ]);
    const client = new DatevClient(config, { transport: ft.transport });
    const domains = await client.listDomains("name eq 'Bestand'");
    expect(domains[0].folders?.[0].registers?.[0]).toEqual({ id: 100, name: 'R' });
    expect(ft.requests[0].url).toContain('/domains?filter=');
  });

  it('listStructureItems hits the nested path', async () => {
    const ft = makeTransport([{ status: 200, body: [{ name: 'Seite 1', type: 2, document_file_id: 7 }] }]);
    const client = new DatevClient(config, { transport: ft.transport });
    const items = await client.listStructureItems('D9');
    expect(items[0]).toEqual({ name: 'Seite 1', type: 2, documentFileId: 7 });
    expect(ft.requests[0].url).toBe(
      'https://localhost:58452/datev/api/dms/v2/documents/D9/structure-items',
    );
  });

  it('getInfo maps versions', async () => {
    const ft = makeTransport([
      { status: 200, body: { environment: 'PROD', data_path: 'C:/data', is_client_installed: true, versions: [{ name: 'DMS', number: '2.3.1' }] } },
    ]);
    const client = new DatevClient(config, { transport: ft.transport });
    const info = await client.getInfo();
    expect(info).toEqual({ environment: 'PROD', dataPath: 'C:/data', isClientInstalled: true, versions: [{ name: 'DMS', number: '2.3.1' }] });
  });

  it('getDocumentFile returns content type + body with octet-stream Accept', async () => {
    const ft = makeTransport([{ status: 200, text: 'BINARYBYTES', headers: { 'content-type': 'application/pdf' } }]);
    const client = new DatevClient(config, { transport: ft.transport });
    const file = await client.getDocumentFile('123');
    expect(file).toEqual({ contentType: 'application/pdf', body: 'BINARYBYTES' });
    expect(ft.requests[0].headers.Accept).toBe('application/octet-stream');
    expect(ft.requests[0].url).toBe('https://localhost:58452/datev/api/dms/v2/document-files/123');
  });
});

describe('DatevClient error handling', () => {
  it('throws DatevAuthError on 401', async () => {
    const ft = makeTransport([{ status: 401, body: { error: 'unauthorized' } }]);
    const client = new DatevClient(config, { transport: ft.transport });
    await expect(client.listDocuments()).rejects.toBeInstanceOf(DatevAuthError);
  });

  it('throws DatevError with status on 500', async () => {
    const ft = makeTransport([{ status: 500, body: { error: 'boom' } }]);
    const client = new DatevClient(config, { transport: ft.transport });
    await expect(client.listDocuments()).rejects.toMatchObject({ name: 'DatevError', status: 500 });
  });

  it('throws DatevError on invalid JSON', async () => {
    const ft = makeTransport([{ status: 200, text: '<<not json>>' }]);
    const client = new DatevClient(config, { transport: ft.transport });
    await expect(client.listDocuments()).rejects.toThrow(/Invalid JSON/);
  });

  it('surfaces a required-field mapping error', async () => {
    const ft = makeTransport([{ status: 200, body: [{ description: 'no id' }] }]);
    const client = new DatevClient(config, { transport: ft.transport });
    await expect(client.listDocuments()).rejects.toBeInstanceOf(DatevError);
  });

  it('throws DatevLicenseError on a 200 body that is a "No License" envelope', async () => {
    const ft = makeTransport([
      {
        status: 200,
        body: {
          error_description:
            'No License found for component K0001928 ... product number 63218 ...',
          request_id: 'abc',
        },
      },
    ]);
    const client = new DatevClient(config, { transport: ft.transport });
    await expect(client.getInfo()).rejects.toBeInstanceOf(DatevLicenseError);
  });

  it('throws DatevLicenseError when a 403 carries a license envelope', async () => {
    const ft = makeTransport([{ status: 403, body: { error_description: 'Keine Lizenz vorhanden' } }]);
    const client = new DatevClient(config, { transport: ft.transport });
    await expect(client.listDocuments()).rejects.toBeInstanceOf(DatevLicenseError);
  });

  it('throws a plain DatevError for a non-license error envelope', async () => {
    const ft = makeTransport([{ status: 200, body: { error_description: 'Something else broke' } }]);
    const client = new DatevClient(config, { transport: ft.transport });
    const p = client.getInfo();
    await expect(p).rejects.toBeInstanceOf(DatevError);
    await expect(p).rejects.not.toBeInstanceOf(DatevLicenseError);
  });
});

describe('DatevClient SSO mode (no credentials)', () => {
  it('sends NO Authorization header when configured without username/password', async () => {
    const ft = makeTransport([{ status: 200, body: [] }]);
    const client = new DatevClient({ baseUrl: config.baseUrl }, { transport: ft.transport });
    await client.listDocuments();
    expect(ft.requests[0].headers.Authorization).toBeUndefined();
    expect(ft.requests[0].headers.Accept).toBe('application/json');
  });
});
