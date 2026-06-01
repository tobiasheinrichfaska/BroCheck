// Real HTTP transport with optional mutual-TLS client certificate — the production
// implementation of the injected `Transport`. Uses only node: built-ins (no deps).
//
// This file does real network + TLS, so it is exercised by integration testing, not
// unit tests. All the request-shaping/auth/mapping logic it feeds lives in the other
// datev/*.ts modules and IS unit-tested there.

import { readFileSync } from 'node:fs';
import https from 'node:https';
import type { DatevConfig, HttpRequest, HttpResponse, Transport } from './types';

/** Build a Transport. If cert/key paths are configured, every request presents the
 *  client certificate (mTLS), as DATEVconnect / api.datev.de require. */
export function createNodeTransport(config: DatevConfig): Transport {
  const agent =
    config.clientCertPath && config.clientKeyPath
      ? new https.Agent({
          cert: readFileSync(config.clientCertPath),
          key: readFileSync(config.clientKeyPath),
          keepAlive: true,
        })
      : undefined;

  return (req: HttpRequest): Promise<HttpResponse> =>
    new Promise<HttpResponse>((resolve, reject) => {
      const url = new URL(req.url);
      const request = https.request(
        url,
        {
          method: req.method,
          headers: req.headers,
          agent,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => {
            const headers: Record<string, string> = {};
            for (const [k, v] of Object.entries(res.headers)) {
              if (typeof v === 'string') headers[k] = v;
              else if (Array.isArray(v)) headers[k] = v.join(', ');
            }
            resolve({
              status: res.statusCode ?? 0,
              headers,
              text: Buffer.concat(chunks).toString('utf8'),
            });
          });
        },
      );
      request.on('error', reject);
      if (req.body !== undefined) request.write(req.body);
      request.end();
    });
}
