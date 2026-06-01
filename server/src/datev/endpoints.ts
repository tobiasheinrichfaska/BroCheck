// Data-driven endpoint catalog for the DATEVconnect DMS API v2. Adding a call means
// adding a descriptor; the client consumes these generically. Paths are relative to
// DatevConfig.baseUrl (e.g. https://localhost:58452/datev/api/dms/v2).

import { DatevImmutableError, type EndpointEffect, type HttpMethod } from './types';

export interface EndpointDescriptor {
  name: string;
  method: HttpMethod;
  /** Path template with `:param` placeholders. */
  path: string;
  /** Read + append-only: only 'read' and 'create' are allowed — never 'update'/'delete'. */
  effect: EndpointEffect;
}

// Every endpoint is read-only today. New endpoints may ONLY be 'read' or 'create'
// (saving a NEW file). There is no 'update'/'delete' effect, and the guard below
// rejects destructive verbs — DATEV data must never be changed or deleted.
export const ENDPOINTS = {
  getInfo: { name: 'getInfo', method: 'GET', path: '/info', effect: 'read' },
  listDomains: { name: 'listDomains', method: 'GET', path: '/domains', effect: 'read' },
  listDocuments: { name: 'listDocuments', method: 'GET', path: '/documents', effect: 'read' },
  getDocument: { name: 'getDocument', method: 'GET', path: '/documents/:id', effect: 'read' },
  listStructureItems: {
    name: 'listStructureItems',
    method: 'GET',
    path: '/documents/:id/structure-items',
    effect: 'read',
  },
  getDocumentFile: {
    name: 'getDocumentFile',
    method: 'GET',
    path: '/document-files/:documentFileId',
    effect: 'read',
  },
} as const satisfies Record<string, EndpointDescriptor>;

export type EndpointName = keyof typeof ENDPOINTS;

/**
 * Tripwire enforcing the read + append-only invariant; called before every request.
 * Permits GET (read) and POST whose effect is 'create' (save a NEW file). Rejects any
 * destructive verb or effect with DatevImmutableError. Existing DATEV data is never
 * changed or deleted.
 */
export function assertReadOrAppendOnly(descriptor: EndpointDescriptor): void {
  const readOk = descriptor.effect === 'read' && descriptor.method === 'GET';
  const createOk = descriptor.effect === 'create' && descriptor.method === 'POST';
  if (!readOk && !createOk) {
    throw new DatevImmutableError(
      `Refused "${descriptor.name}" (${descriptor.method}/${descriptor.effect}): ` +
        'DATEV is read + append-only — existing data must never be changed or deleted.',
    );
  }
}

/** Substitute `:param` placeholders, URL-encoding each value. Throws on a missing param. */
export function buildPath(template: string, params: Record<string, string> = {}): string {
  return template.replace(/:([A-Za-z0-9_]+)/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) throw new Error(`Missing path param: ${key}`);
    return encodeURIComponent(value);
  });
}

/** Compose the full request URL from base + descriptor + path params + optional query. */
export function buildUrl(
  baseUrl: string,
  descriptor: EndpointDescriptor,
  params: Record<string, string> = {},
  query: Record<string, string | number | undefined> = {},
): string {
  const base = baseUrl.replace(/\/+$/, '');
  const path = buildPath(descriptor.path, params);
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${base}${path}${qs ? `?${qs}` : ''}`;
}
