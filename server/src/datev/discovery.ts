// Best-effort discovery of a DATEVconnect DMS server on the local network.
//
// DATEVconnect does NOT advertise itself (no mDNS/SSDP). It is a plain web server on
// fixed ports, and binds localhost by default — so discovery only finds it if network
// access was explicitly enabled on the DATEV server + firewall. We actively scan the
// local /24 for the fixed port and confirm each hit with the DATEVconnect fingerprint.
//
// The pure helpers (fingerprint + subnet enumeration) are unit-tested; the scan is I/O.

import net from 'node:net';
import https from 'node:https';
import os from 'node:os';
import type { HttpResponse } from './types';

export const DATEV_DMS_HTTPS_PORT = 58452;
export const DATEV_DMS_BASE_PATH = '/datev/api/dms/v2';

export interface DiscoveryHit {
  host: string;
  port: number;
  baseUrl: string;
  status: number;
  /** Auth schemes offered (from WWW-Authenticate), if seen. */
  authSchemes: string[];
  /** true = reachable & licensed, false = reachable but unlicensed, null = unknown. */
  licensed: boolean | null;
}

/** Does an `/info` response look like DATEVconnect DMS? (401 challenge, DMS error
 *  envelope, or a real info payload.) Pure — unit-tested. */
export function isDatevConnectInfoResponse(res: HttpResponse): boolean {
  const wwwAuth = (res.headers['www-authenticate'] ?? '').toLowerCase();
  if (res.status === 401 && /negotiate|ntlm|basic/.test(wwwAuth)) return true;
  try {
    const body = JSON.parse(res.text) as Record<string, unknown>;
    if ('request_id' in body || 'error_description' in body) return true; // DMS envelope
    if ('environment' in body || 'data_path' in body || 'is_client_installed' in body) return true;
  } catch {
    /* not JSON */
  }
  return false;
}

/** Was the (fingerprinted) response a missing-license signal? null if unknown. */
export function licensedFromResponse(res: HttpResponse): boolean | null {
  if (res.status === 200) {
    try {
      const body = JSON.parse(res.text) as Record<string, unknown>;
      if ('error_description' in body) return !/lizenz|license|63218|K0001928/i.test(String(body.error_description));
      return true;
    } catch {
      return null;
    }
  }
  return null; // 401 (auth required) → can't tell licensing yet
}

/** All host addresses of the /24 containing `ip`, excluding network/broadcast/self. Pure. */
export function hostsForIpv4(ip: string): string[] {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return [];
  const [a, b, c, self] = parts;
  const out: string[] = [];
  for (let d = 1; d <= 254; d++) {
    if (d === self) continue;
    out.push(`${a}.${b}.${c}.${d}`);
  }
  return out;
}

/** Local non-internal IPv4 addresses of this machine. */
export function localIpv4s(): string[] {
  const out: string[] = [];
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const a of addrs ?? []) {
      if (a.family === 'IPv4' && !a.internal) out.push(a.address);
    }
  }
  return out;
}

function tcpOpen(host: string, port: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
    socket.once('error', () => resolve(false));
    socket.connect(port, host);
  });
}

function httpsInfo(host: string, port: number, timeoutMs: number): Promise<HttpResponse | null> {
  return new Promise((resolve) => {
    const req = https.request(
      { host, port, path: `${DATEV_DMS_BASE_PATH}/info`, method: 'GET', timeout: timeoutMs, rejectUnauthorized: false },
      (r) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => {
          const headers: Record<string, string> = {};
          for (const [k, v] of Object.entries(r.headers)) {
            if (typeof v === 'string') headers[k.toLowerCase()] = v;
            else if (Array.isArray(v)) headers[k.toLowerCase()] = v.join(', ');
          }
          resolve({ status: r.statusCode ?? 0, headers, text: Buffer.concat(chunks).toString('utf8') });
        });
      },
    );
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.on('error', () => resolve(null));
    req.end();
  });
}

async function mapLimited<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

export interface DiscoverOptions {
  port?: number;
  tcpTimeoutMs?: number;
  httpTimeoutMs?: number;
  concurrency?: number;
}

/** Scan every local /24 for a DATEVconnect DMS server. Returns confirmed hits. */
export async function discoverDatevConnect(options: DiscoverOptions = {}): Promise<DiscoveryHit[]> {
  const port = options.port ?? DATEV_DMS_HTTPS_PORT;
  const tcpTimeoutMs = options.tcpTimeoutMs ?? 400;
  const httpTimeoutMs = options.httpTimeoutMs ?? 2500;
  const concurrency = options.concurrency ?? 64;

  const candidates = [...new Set(localIpv4s().flatMap(hostsForIpv4))];
  const hits: DiscoveryHit[] = [];

  await mapLimited(candidates, concurrency, async (host) => {
    if (!(await tcpOpen(host, port, tcpTimeoutMs))) return;
    const res = await httpsInfo(host, port, httpTimeoutMs);
    if (!res || !isDatevConnectInfoResponse(res)) return;
    const authSchemes = (res.headers['www-authenticate'] ?? '')
      .split(',')
      .map((s) => s.trim().split(' ')[0])
      .filter(Boolean);
    hits.push({
      host,
      port,
      baseUrl: `https://${host}:${port}${DATEV_DMS_BASE_PATH}`,
      status: res.status,
      authSchemes,
      licensed: licensedFromResponse(res),
    });
  });

  return hits;
}
