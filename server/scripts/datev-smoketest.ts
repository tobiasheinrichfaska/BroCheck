// Feasibility / connectivity check against a LIVE DATEVconnect DMS instance.
// Run this ON the DATEV workstation (where DATEVconnect listens on localhost).
//
//   Basic:  $env:DATEV_BASE_URL="https://localhost:58452/datev/api/dms/v2"
//           $env:DATEV_USER="user@domain.local"; $env:DATEV_PASSWORD="…"
//           $env:DATEV_ALLOW_SELF_SIGNED="true"; npm run datev:check
//   SSO:    $env:DATEV_BASE_URL="https://localhost:58452/datev/api/dms/v2"
//           $env:DATEV_AUTH="sso"; $env:DATEV_ALLOW_SELF_SIGNED="true"; npm run datev:check
//
// Exit: 0 = reachable & responding, 1 = call failed, 2 = not configured,
//       3 = reachable but the DMS component is not licensed.

import { datevClientFromEnv } from '../src/datev/from-env';
import { DatevError, DatevLicenseError } from '../src/datev/types';

async function main(): Promise<void> {
  const { client, mode, baseUrl, reason } = datevClientFromEnv();
  if (!client) {
    console.error(`✖ DATEV not configured — ${reason}`);
    process.exit(2);
  }

  console.log(`→ Connecting to ${baseUrl}  (auth=${mode})`);
  try {
    const info = await client.getInfo();
    console.log(`✓ /info            → ${JSON.stringify(info)}`);
    const domains = await client.listDomains();
    console.log(`✓ /domains         → ${domains.length} domain(s)` + (domains[0]?.name ? ` (e.g. "${domains[0].name}")` : ''));
    const docs = await client.listDocuments({ top: 1 });
    console.log(`✓ /documents?top=1 → ${docs.length} document(s)` + (docs[0] ? ` (e.g. "${docs[0].description ?? docs[0].id}")` : ''));
    console.log('\n✅ DATEVconnect reachable and the BroCheck interface works against it.');
    process.exit(0);
  } catch (err) {
    if (err instanceof DatevLicenseError) {
      console.error('\n⚠ DATEVconnect authenticated, but the DMS component is NOT licensed.');
      console.error(`  ${err.message}`);
      console.error('  → Order "DATEVconnect Dokumentenmanagement" (product 63218) to enable it.');
      process.exit(3);
    }
    console.error('\n✖ DATEVconnect check FAILED.');
    if (err instanceof DatevError) {
      console.error(`  ${err.name}: ${err.message}`);
      if (err.status) console.error(`  HTTP status: ${err.status}`);
      if (err.body) console.error(`  Body: ${String(err.body).slice(0, 300)}`);
      console.error(
        '\n  Hints: 401 → check credentials (Basic needs the UPN form user@domain).' +
          ' ECONNREFUSED → DATEVconnect not running/wrong port. CERT errors → DATEV_ALLOW_SELF_SIGNED=true.',
      );
    } else {
      console.error(`  ${(err as Error).name}: ${(err as Error).message}`);
    }
    process.exit(1);
  }
}

void main();
