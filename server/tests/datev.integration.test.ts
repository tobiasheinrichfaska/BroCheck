// Integration test against a LIVE DATEVconnect. Skipped automatically unless
// DATEV_BASE_URL + DATEV_USER + DATEV_PASSWORD are set, so `npm test` stays green on
// dev machines. On the DATEV workstation, set those env vars and run `npm test` to
// exercise the real interface end-to-end (no fakes).

import { describe, it, expect } from 'vitest';
import { DatevClient } from '../src/datev/client';
import { createNodeTransport } from '../src/datev/transport';
import type { DatevConfig } from '../src/datev/types';

const { DATEV_BASE_URL, DATEV_USER, DATEV_PASSWORD, DATEV_ALLOW_SELF_SIGNED } = process.env;
const configured = Boolean(DATEV_BASE_URL && DATEV_USER && DATEV_PASSWORD);

function makeClient(): DatevClient {
  const config: DatevConfig = {
    baseUrl: DATEV_BASE_URL!,
    username: DATEV_USER!,
    password: DATEV_PASSWORD!,
    allowSelfSignedTls: DATEV_ALLOW_SELF_SIGNED === 'true',
  };
  return new DatevClient(config, { transport: createNodeTransport(config) });
}

describe.skipIf(!configured)('DATEVconnect live integration', () => {
  it('GET /info returns version data', async () => {
    const info = await makeClient().getInfo();
    expect(info).toBeTypeOf('object');
  });

  it('GET /domains returns an array', async () => {
    const domains = await makeClient().listDomains();
    expect(Array.isArray(domains)).toBe(true);
  });

  it('GET /documents?top=1 returns at most one mapped document', async () => {
    const docs = await makeClient().listDocuments({ top: 1 });
    expect(Array.isArray(docs)).toBe(true);
    expect(docs.length).toBeLessThanOrEqual(1);
    if (docs[0]) expect(typeof docs[0].id).toBe('string');
  });
});
