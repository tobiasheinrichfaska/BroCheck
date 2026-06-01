// BroCheck backend. Serves the local API the React UI talks to, and is the only place
// that reaches DATEVconnect (see ./datev). The checklist logic engine is imported from
// @brocheck/shared so server and UI share one source of truth.

import express from 'express';
import { createRun, answerNode, type ChecklistTemplate } from '@brocheck/shared';
import { DatevClient } from './datev/client';
import { createNodeTransport } from './datev/transport';
import type { DatevConfig } from './datev/types';
import { createDatevRouter } from './routes/datev';

const PORT = Number(process.env.PORT ?? 5179);
const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'brocheck-server' });
});

// Build the DATEV client from env, or leave it null (routes then return 503).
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
app.use('/api/datev', createDatevRouter({ client: datevClient }));

// Checklist template/run endpoints (in-memory placeholder).
const templates = new Map<string, ChecklistTemplate>();

app.get('/api/templates', (_req, res) => {
  res.json([...templates.values()]);
});

app.post('/api/runs', (req, res) => {
  const template = templates.get(req.body?.templateId);
  if (!template) {
    res.status(404).json({ error: 'unknown templateId' });
    return;
  }
  res.json(createRun(template, crypto.randomUUID()));
});
void answerNode;

app.listen(PORT, () => {
  console.log(`BroCheck server listening on http://localhost:${PORT}`);
  console.log(`DATEV: ${datevClient ? 'configured' : 'NOT configured (set DATEV_BASE_URL/DATEV_USER/DATEV_PASSWORD)'}`);
});
