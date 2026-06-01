// /api/datev routes. The browser calls these; it never calls DATEVconnect directly
// (it can't reach localhost cross-origin and must not hold the DMS password). The
// router is built from an injected client so it is unit-testable with a fake client.

import { Router, type Request, type Response } from 'express';
import type { DatevClient } from '../datev/client';
import { discoverDatevConnect } from '../datev/discovery';
import { DatevAuthError, DatevError, DatevLicenseError } from '../datev/types';

export interface DatevRouterDeps {
  /** The configured client, or null when DATEV credentials are absent. */
  client: DatevClient | null;
}

export function createDatevRouter(deps: DatevRouterDeps): Router {
  const router = Router();

  const run = async (res: Response, fn: (client: DatevClient) => Promise<unknown>): Promise<void> => {
    if (!deps.client) {
      res.status(503).json({ error: 'DATEV not configured', hint: 'set DATEV_BASE_URL/DATEV_USER/DATEV_PASSWORD' });
      return;
    }
    try {
      res.json(await fn(deps.client));
    } catch (err) {
      if (err instanceof DatevLicenseError) {
        // 402 Payment Required — the DMS component needs a license (product 63218).
        res.status(402).json({ error: 'license_missing', message: err.message });
      } else if (err instanceof DatevAuthError) {
        res.status(401).json({ error: 'DATEV authentication failed' });
      } else if (err instanceof DatevError) {
        // Upstream DMS error → 502 unless it carried an explicit status.
        res.status(err.status && err.status >= 400 ? err.status : 502).json({ error: err.message });
      } else {
        res.status(500).json({ error: 'Unexpected server error' });
      }
    }
  };

  // Discovery does not need a configured client (it finds a server to configure).
  router.get('/discover', async (_req, res) => {
    try {
      res.json(await discoverDatevConnect());
    } catch {
      res.status(500).json({ error: 'discovery failed' });
    }
  });

  router.get('/info', (_req, res) => run(res, (c) => c.getInfo()));

  router.get('/domains', (req: Request, res) =>
    run(res, (c) => c.listDomains(typeof req.query.filter === 'string' ? req.query.filter : undefined)),
  );

  router.get('/documents', (req: Request, res) =>
    run(res, (c) =>
      c.listDocuments({
        filter: typeof req.query.filter === 'string' ? req.query.filter : undefined,
        top: req.query.top !== undefined ? Number(req.query.top) : undefined,
        skip: req.query.skip !== undefined ? Number(req.query.skip) : undefined,
      }),
    ),
  );

  router.get('/documents/:id', (req: Request, res) => run(res, (c) => c.getDocument(req.params.id)));

  router.get('/documents/:id/structure-items', (req: Request, res) =>
    run(res, (c) => c.listStructureItems(req.params.id)),
  );

  return router;
}
