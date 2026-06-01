// Scan the local network for a DATEVconnect DMS server and print the DATEV_BASE_URL to use.
// Run on a machine on the same LAN as the DATEV server:  npm run datev:discover
//
// Note: only finds DATEVconnect if network access was enabled on the DATEV server and the
// firewall allows port 58452. By default DATEVconnect is localhost-only (nothing to find).

import { discoverDatevConnect, localIpv4s } from '../src/datev/discovery';

async function main(): Promise<void> {
  console.log(`Scanning local /24 networks (${localIpv4s().join(', ') || 'no network interface'}) for DATEVconnect…`);
  const hits = await discoverDatevConnect();
  if (hits.length === 0) {
    console.log('No DATEVconnect server found on the LAN.');
    console.log('Likely reasons: it binds localhost only (default), or the firewall blocks port 58452.');
    console.log('→ Easiest path: run BroCheck ON the DATEV server and use https://localhost:58452/datev/api/dms/v2');
    process.exit(1);
  }
  console.log(`Found ${hits.length} DATEVconnect server(s):\n`);
  for (const h of hits) {
    const lic = h.licensed === false ? 'unlicensed (product 63218 missing)' : h.licensed === true ? 'licensed' : 'auth required';
    console.log(`  ${h.baseUrl}`);
    console.log(`     status=${h.status}  auth=${h.authSchemes.join('/') || '?'}  dms=${lic}`);
  }
  console.log(`\nSet:  $env:DATEV_BASE_URL="${hits[0].baseUrl}"`);
  process.exit(0);
}

void main();
