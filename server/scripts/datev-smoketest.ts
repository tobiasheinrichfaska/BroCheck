// Feasibility / connectivity check against a LIVE DATEVconnect DMS instance.
// Run this ON the DATEV workstation (where DATEVconnect listens on localhost).
//
//   $env:DATEV_BASE_URL="https://localhost:58452/datev/api/dms/v2"
//   $env:DATEV_USER="<dms-user>"; $env:DATEV_PASSWORD="<dms-password>"
//   $env:DATEV_ALLOW_SELF_SIGNED="true"
//   npm run datev:check        (from the server package, via tsx)
//
// Exit codes: 0 = reachable & responding, 1 = call failed, 2 = not configured.

import { DatevClient } from '../src/datev/client';
import { createNodeTransport } from '../src/datev/transport';
import { DatevError, type DatevConfig } from '../src/datev/types';

function readConfig(): DatevConfig | null {
  const { DATEV_BASE_URL, DATEV_USER, DATEV_PASSWORD, DATEV_ALLOW_SELF_SIGNED } = process.env;
  if (!DATEV_BASE_URL || !DATEV_USER || !DATEV_PASSWORD) return null;
  return {
    baseUrl: DATEV_BASE_URL,
    username: DATEV_USER,
    password: DATEV_PASSWORD,
    allowSelfSignedTls: DATEV_ALLOW_SELF_SIGNED === 'true',
  };
}

async function main(): Promise<void> {
  const cfg = readConfig();
  if (!cfg) {
    console.error(
      '✖ DATEV not configured.\n' +
        '  Set DATEV_BASE_URL, DATEV_USER, DATEV_PASSWORD' +
        ' (and DATEV_ALLOW_SELF_SIGNED=true for the localhost self-signed cert).',
    );
    process.exit(2);
  }

  console.log(`→ Connecting to ${cfg.baseUrl}`);
  console.log(`  user=${cfg.username}  self-signed TLS allowed=${!!cfg.allowSelfSignedTls}`);
  const client = new DatevClient(cfg, { transport: createNodeTransport(cfg) });

  try {
    const info = await client.getInfo();
    console.log(`✓ /info            → ${JSON.stringify(info)}`);

    const domains = await client.listDomains();
    console.log(`✓ /domains         → ${domains.length} domain(s)` +
      (domains[0]?.name ? ` (e.g. "${domains[0].name}")` : ''));

    const docs = await client.listDocuments({ top: 1 });
    console.log(`✓ /documents?top=1 → ${docs.length} document(s)` +
      (docs[0] ? ` (e.g. "${docs[0].description ?? docs[0].id}")` : ''));

    console.log('\n✅ DATEVconnect is reachable and the BroCheck interface works against it.');
    process.exit(0);
  } catch (err) {
    console.error('\n✖ DATEVconnect check FAILED.');
    if (err instanceof DatevError) {
      console.error(`  ${err.name}: ${err.message}`);
      if (err.status) console.error(`  HTTP status: ${err.status}`);
      if (err.body) console.error(`  Body: ${String(err.body).slice(0, 300)}`);
      console.error(
        '\n  Hints: 401 → check user/password. ECONNREFUSED → DATEVconnect not running / wrong port.\n' +
          '  CERT/SELF_SIGNED errors → set DATEV_ALLOW_SELF_SIGNED=true.',
      );
    } else {
      console.error(`  ${(err as Error).name}: ${(err as Error).message}`);
    }
    process.exit(1);
  }
}

void main();
