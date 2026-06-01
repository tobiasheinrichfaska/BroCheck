import { describe, it, expect } from 'vitest';
import { buildPath, buildUrl, ENDPOINTS } from '../src/datev/endpoints';

describe('buildPath', () => {
  it('substitutes a single param', () => {
    expect(buildPath('/folders/:folderId/documents', { folderId: 'F1' })).toBe(
      '/folders/F1/documents',
    );
  });

  it('substitutes multiple params', () => {
    expect(buildPath('/a/:x/b/:y', { x: '1', y: '2' })).toBe('/a/1/b/2');
  });

  it('URL-encodes param values', () => {
    expect(buildPath('/folders/:id', { id: 'a/b c' })).toBe('/folders/a%2Fb%20c');
  });

  it('throws when a required param is missing', () => {
    expect(() => buildPath('/folders/:folderId', {})).toThrow(/Missing path param: folderId/);
  });

  it('leaves a template without params untouched', () => {
    expect(buildPath('/clients', {})).toBe('/clients');
  });
});

describe('buildUrl', () => {
  it('joins base + path without a double slash', () => {
    expect(buildUrl('https://api.datev.de/v1/', ENDPOINTS.listMandanten)).toBe(
      'https://api.datev.de/v1/clients',
    );
  });

  it('appends a query string and skips undefined values', () => {
    const url = buildUrl(
      'https://api.datev.de/v1',
      ENDPOINTS.listDocuments,
      { folderId: 'F1' },
      { top: 50, skip: undefined, q: 'a b' },
    );
    expect(url).toBe('https://api.datev.de/v1/folders/F1/documents?top=50&q=a%20b');
  });

  it('produces no "?" when query is empty', () => {
    expect(buildUrl('https://x', ENDPOINTS.getDocument, { documentId: 'D9' })).toBe(
      'https://x/documents/D9',
    );
  });
});

describe('ENDPOINTS catalog', () => {
  it('declares the four expected endpoints with GET', () => {
    expect(Object.keys(ENDPOINTS).sort()).toEqual([
      'getDocument',
      'listDocuments',
      'listFolders',
      'listMandanten',
    ]);
    for (const ep of Object.values(ENDPOINTS)) {
      expect(ep.method).toBe('GET');
      expect(ep.path.startsWith('/')).toBe(true);
    }
  });
});
