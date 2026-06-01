import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createDatevRouter } from '../src/routes/datev';
import type { DatevClient } from '../src/datev/client';
import { DatevAuthError, DatevError, DatevLicenseError } from '../src/datev/types';

function appWith(client: Partial<DatevClient> | null) {
  const app = express();
  app.use(express.json());
  app.use('/api/datev', createDatevRouter({ client: client as DatevClient | null }));
  return app;
}

describe('GET /api/datev/* with no client configured', () => {
  it('returns 503', async () => {
    const res = await request(appWith(null)).get('/api/datev/documents');
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/not configured/);
  });
});

describe('GET /api/datev/documents', () => {
  it('returns the client result and forwards filter/top/skip', async () => {
    let received: unknown;
    const client = {
      listDocuments: async (opts: unknown) => {
        received = opts;
        return [{ id: 'A' }];
      },
    };
    const res = await request(appWith(client)).get('/api/datev/documents?filter=x&top=10&skip=2');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 'A' }]);
    expect(received).toEqual({ filter: 'x', top: 10, skip: 2 });
  });
});

describe('GET /api/datev/documents/:id and friends', () => {
  it('passes the id to getDocument', async () => {
    let id: string | undefined;
    const client = { getDocument: async (x: string) => ((id = x), { id: x }) };
    const res = await request(appWith(client)).get('/api/datev/documents/D9');
    expect(res.status).toBe(200);
    expect(id).toBe('D9');
    expect(res.body).toEqual({ id: 'D9' });
  });

  it('routes structure-items', async () => {
    const client = { listStructureItems: async (x: string) => [{ name: 's', type: 1, documentId: x }] };
    const res = await request(appWith(client)).get('/api/datev/documents/D9/structure-items');
    expect(res.status).toBe(200);
    expect(res.body[0].documentId).toBe('D9');
  });

  it('routes domains', async () => {
    const client = { listDomains: async () => [{ id: 1 }] };
    const res = await request(appWith(client)).get('/api/datev/domains');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 1 }]);
  });
});

describe('error mapping', () => {
  it('maps DatevAuthError → 401', async () => {
    const client = { getInfo: async () => { throw new DatevAuthError('nope', 401); } };
    const res = await request(appWith(client)).get('/api/datev/info');
    expect(res.status).toBe(401);
  });

  it('maps DatevLicenseError → 402 with a license_missing payload', async () => {
    const client = { getInfo: async () => { throw new DatevLicenseError('No License ... 63218'); } };
    const res = await request(appWith(client)).get('/api/datev/info');
    expect(res.status).toBe(402);
    expect(res.body.error).toBe('license_missing');
    expect(res.body.message).toMatch(/63218/);
  });

  it('maps a DatevError with status → that status', async () => {
    const client = { getInfo: async () => { throw new DatevError('boom', 500); } };
    const res = await request(appWith(client)).get('/api/datev/info');
    expect(res.status).toBe(500);
  });

  it('maps a DatevError without status → 502', async () => {
    const client = { getInfo: async () => { throw new DatevError('weird'); } };
    const res = await request(appWith(client)).get('/api/datev/info');
    expect(res.status).toBe(502);
  });

  it('maps an unexpected error → 500', async () => {
    const client = { getInfo: async () => { throw new Error('???'); } };
    const res = await request(appWith(client)).get('/api/datev/info');
    expect(res.status).toBe(500);
  });
});
