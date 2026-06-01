// BroCheck backend launcher. Builds the DATEV client + SPA, then starts the server.
// Used for `npm run dev:server`, `node dist/server.cjs`, and the packaged exe.

import { createApp } from './app';
import { DatevClient } from './datev/client';
import { createNodeTransport } from './datev/transport';
import type { DatevConfig } from './datev/types';
import { loadSpaHtml } from './spa';

const PORT = Number(process.env.PORT ?? 5179);

function buildDatevClient(): DatevClient | null {
  const { DATEV_BASE_URL, DATEV_USER, DATEV_PASSWORD, DATEV_ALLOW_SELF_SIGNED } = process.env;
  if (!DATEV_BASE_URL || !DATEV_USER || !DATEV_PASSWORD) return null;
  const config: DatevConfig = {
    baseUrl: DATEV_BASE_URL,
    username: DATEV_USER,
    password: DATEV_PASSWORD,
    allowSelfSignedTls: DATEV_ALLOW_SELF_SIGNED === 'true',
  };
  return new DatevClient(config, { transport: createNodeTransport(config) });
}

const datevClient = buildDatevClient();
const spaHtml = loadSpaHtml();
const app = createApp({ datevClient, spaHtml });

app.listen(PORT, () => {
  console.log(`BroCheck listening on http://localhost:${PORT}`);
  console.log(`  UI:    ${spaHtml ? `served at http://localhost:${PORT}/` : 'not bundled (use the Vite dev server)'}`);
  console.log(`  DATEV: ${datevClient ? 'configured' : 'NOT configured (set DATEV_BASE_URL/DATEV_USER/DATEV_PASSWORD)'}`);
});
