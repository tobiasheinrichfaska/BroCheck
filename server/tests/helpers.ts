// Test doubles for the DATEV interface: a scriptable fake transport that records
// every request. No real network.

import type { HttpRequest, HttpResponse, Transport } from '../src/datev/types';

export interface ScriptedResponse {
  status: number;
  body?: unknown; // serialized to JSON unless `text` is given
  text?: string;
  headers?: Record<string, string>;
}

export interface FakeTransport {
  transport: Transport;
  requests: HttpRequest[];
  count(): number;
}

/**
 * Build a fake transport from either a queue of responses (consumed in order) or a
 * function mapping a request → response.
 */
export function makeTransport(
  script: ScriptedResponse[] | ((req: HttpRequest) => ScriptedResponse),
): FakeTransport {
  const requests: HttpRequest[] = [];
  const queue = Array.isArray(script) ? [...script] : null;

  const transport: Transport = async (req) => {
    requests.push(req);
    const r = queue ? queue.shift() : (script as (req: HttpRequest) => ScriptedResponse)(req);
    if (!r) throw new Error(`FakeTransport: no scripted response for ${req.method} ${req.url}`);
    const text = r.text ?? (r.body !== undefined ? JSON.stringify(r.body) : '');
    return { status: r.status, headers: r.headers ?? {}, text } satisfies HttpResponse;
  };

  return { transport, requests, count: () => requests.length };
}
