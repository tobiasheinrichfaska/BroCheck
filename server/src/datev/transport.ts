// Real HTTP transport for DATEVconnect — the production implementation of the
// injected `Transport`. Uses only node: built-ins. DATEVconnect serves a self-signed
// certificate on localhost, so TLS verification can be relaxed via config.
//
// Does real network + TLS → exercised by integration testing, not unit tests. The
// request-shaping/auth/mapping logic it feeds lives in the other datev/*.ts modules
// and IS unit-tested there.

import https from 'node:https';
import http from 'node:http';
import type { DatevConfig, HttpRequest, HttpResponse, Transport } from './types';

export function createNodeTransport(config: DatevConfig): Transport {
  const httpsAgent = new https.Agent({
    keepAlive: true,
    rejectUnauthorized: !config.allowSelfSignedTls,
  });

  return (req: HttpRequest): Promise<HttpResponse> =>
    new Promise<HttpResponse>((resolve, reject) => {
      const url = new URL(req.url);
      const isHttps = url.protocol === 'https:';
      const lib = isHttps ? https : http;
      const request = lib.request(
        url,
        {
          method: req.method,
          headers: req.headers,
          ...(isHttps ? { agent: httpsAgent } : {}),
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
