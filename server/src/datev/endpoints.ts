// Data-driven endpoint catalog for the DATEVconnect DMS API v2. Adding a call means
// adding a descriptor; the client consumes these generically. Paths are relative to
// DatevConfig.baseUrl (e.g. https://localhost:58452/datev/api/dms/v2).

import type { HttpMethod } from './types';

export interface EndpointDescriptor {
  name: string;
  method: HttpMethod;
  /** Path template with `:param` placeholders. */
  path: string;
}

export const ENDPOINTS = {
  getInfo: { name: 'getInfo', method: 'GET', path: '/info' },
  listDomains: { name: 'listDomains', method: 'GET', path: '/domains' },
  listDocuments: { name: 'listDocuments', method: 'GET', path: '/documents' },
  getDocument: { name: 'getDocument', method: 'GET', path: '/documents/:id' },
  listStructureItems: {
    name: 'listStructureItems',
    method: 'GET',
    path: '/documents/:id/structure-items',
  },
  getDocumentFile: {
    name: 'getDocumentFile',
    method: 'GET',
    path: '/document-files/:documentFileId',
  },
} as const satisfies Record<string, EndpointDescriptor>;

export type EndpointName = keyof typeof ENDPOINTS;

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
