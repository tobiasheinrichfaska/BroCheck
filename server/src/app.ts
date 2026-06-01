// Express app factory. Pure-ish: takes its dependencies (DATEV client, SPA html) so it
// can be built for dev, for `node dist/server.cjs`, or for the packaged exe identically.

import express, { type Express } from 'express';
import { createRun, answerNode, type ChecklistTemplate } from '@brocheck/shared';
import type { DatevClient } from './datev/client';
import { createDatevRouter } from './routes/datev';

export interface AppOptions {
  /** Configured DATEV client, or null → /api/datev returns 503. */
  datevClient: DatevClient | null;
  /** Built single-file SPA HTML to serve, or null → API-only (dev uses Vite). */
  spaHtml: string | null;
}

export function createApp(options: AppOptions): Express {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'brocheck-server', datev: options.datevClient ? 'configured' : 'unconfigured' });
  });

  app.use('/api/datev', createDatevRouter({ client: options.datevClient }));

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

  // Serve the SPA for any non-API GET (client-side routing) when it is bundled in.
  if (options.spaHtml) {
    const html = options.spaHtml;
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.type('html').send(html);
    });
  }

  return app;
}
