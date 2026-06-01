// Windows SSO transport: authenticates to DATEVconnect as the CURRENT WINDOWS USER
// (HTTP Negotiate/NTLM) with NO stored or typed credentials.
//
// Passwordless Windows auth needs the OS security layer (SSPI), which a Node SEA exe
// cannot load as a native module — so we shell out to the OS `curl.exe` (present on
// Windows 10/11) with `--negotiate -u :`. curl uses the logged-in user's token.
//
// The pure response parser below is unit-tested; the spawn itself is integration-only.

import { execFile } from 'node:child_process';
import type { DatevConfig, HttpRequest, HttpResponse, Transport } from './types';

/** Parse `curl -i` output into an HttpResponse. During Negotiate/NTLM auth curl may
 *  emit several header blocks (the 401 challenge then the final response); we keep the
 *  LAST status + headers and treat the remainder as the body. */
export function parseCurlResponse(raw: string): HttpResponse {
  let rest = raw.replace(/\r\n/g, '\n');
  let status = 0;
  let headers: Record<string, string> = {};

  while (rest.startsWith('HTTP/')) {
    const boundary = rest.indexOf('\n\n');
    const headBlock = boundary === -1 ? rest : rest.slice(0, boundary);
    rest = boundary === -1 ? '' : rest.slice(boundary + 2);

    const lines = headBlock.split('\n');
    const statusMatch = lines[0].match(/HTTP\/[\d.]+\s+(\d+)/);
    if (statusMatch) status = Number(statusMatch[1]);
    headers = {};
    for (const line of lines.slice(1)) {
      const c = line.indexOf(':');
      if (c > 0) headers[line.slice(0, c).trim().toLowerCase()] = line.slice(c + 1).trim();
    }
    // A 1xx/auth-challenge block (e.g. 100 Continue, or a 401 followed by the real
    // response) is followed by another "HTTP/" block — loop and overwrite.
  }

  return { status, headers, text: rest };
}

export function createCurlSsoTransport(config: DatevConfig): Transport {
  const curl = process.env.DATEV_CURL_PATH || 'curl.exe';

  return (req: HttpRequest): Promise<HttpResponse> =>
    new Promise<HttpResponse>((resolve, reject) => {
      const args = ['-s', '-i', '--negotiate', '-u', ':', '-X', req.method];
      if (config.allowSelfSignedTls) args.push('-k');
      for (const [k, v] of Object.entries(req.headers)) args.push('-H', `${k}: ${v}`);
      if (req.body !== undefined) args.push('--data-binary', req.body);
      args.push(req.url);

      execFile(curl, args, { maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (err, stdout) => {
        if (err && !stdout) {
          reject(new Error(`curl SSO request failed: ${err.message}`));
          return;
        }
        resolve(parseCurlResponse(stdout));
      });
    });
}
