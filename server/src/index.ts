// BroCheck backend launcher. Builds the DATEV client + SPA, then starts the server.
// Used for `npm run dev:server`, `node dist/server.cjs`, and the packaged exe.

import { createApp } from './app';
import { datevClientFromEnv } from './datev/from-env';
import { loadSpaHtml } from './spa';

const PORT = Number(process.env.PORT ?? 5179);

const datev = datevClientFromEnv();
const spaHtml = loadSpaHtml();
const app = createApp({ datevClient: datev.client, spaHtml });

app.listen(PORT, () => {
  console.log(`BroCheck listening on http://localhost:${PORT}`);
  console.log(`  UI:    ${spaHtml ? `served at http://localhost:${PORT}/` : 'not bundled (use the Vite dev server)'}`);
  console.log(
    `  DATEV: ${
      datev.client
        ? `configured (auth=${datev.mode}, self-signed TLS ${datev.allowSelfSignedTls ? 'trusted' : 'strict'})`
        : `NOT configured — ${datev.reason}`
    }`,
  );
});
