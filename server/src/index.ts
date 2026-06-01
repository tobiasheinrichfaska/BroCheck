// BroCheck backend. Serves a local API the React UI talks to, and is the only
// place allowed to reach DATEV (see ./datev/client.ts). The checklist logic
// engine is imported from @brocheck/shared so server and UI share one source of truth.

import express from 'express';
import { createRun, answerNode, type ChecklistTemplate } from '@brocheck/shared';

const PORT = Number(process.env.PORT ?? 5179);
const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'brocheck-server' });
});

// Placeholder demonstrating the engine wired up end-to-end. Real persistence and
// template storage come later (in-memory only for now).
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

// Note: answerNode is re-exported here only to keep the import meaningful until
// the run-state endpoints are built out.
void answerNode;

app.listen(PORT, () => {
  console.log(`BroCheck server listening on http://localhost:${PORT}`);
});
