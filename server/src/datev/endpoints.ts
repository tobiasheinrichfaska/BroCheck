// Data-driven endpoint catalog. Adding a DATEV call means adding a descriptor here,
// not writing new request code. The client consumes these descriptors generically.

import type { HttpMethod } from './types';

export interface EndpointDescriptor {
  name: string;
  method: HttpMethod;
  /** Path template with `:param` placeholders, relative to DatevConfig.baseUrl. */
  path: string;
}

export const ENDPOINTS = {
  listMandanten: { name: 'listMandanten', method: 'GET', path: '/clients' },
  listFolders: { name: 'listFolders', method: 'GET', path: '/clients/:mandantId/folders' },
  listDocuments: { name: 'listDocuments', method: 'GET', path: '/folders/:folderId/documents' },
  getDocument: { name: 'getDocument', method: 'GET', path: '/documents/:documentId' },
} as const satisfies Record<string, EndpointDescriptor>;

export type EndpointName = keyof typeof ENDPOINTS;

/** Substitute `:param` placeholders, URL-encoding each value. Throws on a missing param. */
export function buildPath(template: string, params: Record<string, string>): string {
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
