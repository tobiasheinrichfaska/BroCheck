import { describe, it, expect } from 'vitest';
import { buildPath, buildUrl, ENDPOINTS } from '../src/datev/endpoints';

const BASE = 'https://localhost:58452/datev/api/dms/v2';

describe('buildPath', () => {
  it('substitutes a param', () => {
    expect(buildPath('/documents/:id/structure-items', { id: 'abc' })).toBe(
      '/documents/abc/structure-items',
    );
  });

  it('URL-encodes param values', () => {
    expect(buildPath('/documents/:id', { id: 'a/b c' })).toBe('/documents/a%2Fb%20c');
  });

  it('throws on a missing param', () => {
    expect(() => buildPath('/documents/:id', {})).toThrow(/Missing path param: id/);
  });

  it('leaves a param-free template untouched', () => {
    expect(buildPath('/documents', {})).toBe('/documents');
  });
});

describe('buildUrl', () => {
  it('joins base + path with no double slash', () => {
    expect(buildUrl(BASE + '/', ENDPOINTS.listDocuments)).toBe(`${BASE}/documents`);
  });

  it('builds a document URL with the id param', () => {
    expect(buildUrl(BASE, ENDPOINTS.getDocument, { id: 'D9' })).toBe(`${BASE}/documents/D9`);
  });

  it('appends top/skip/filter and skips undefined', () => {
    const url = buildUrl(BASE, ENDPOINTS.listDocuments, {}, { top: 50, skip: undefined, filter: "year eq '2026'" });
    expect(url).toBe(`${BASE}/documents?top=50&filter=year%20eq%20'2026'`);
  });

  it('builds the document-file URL', () => {
    expect(buildUrl(BASE, ENDPOINTS.getDocumentFile, { documentFileId: '123' })).toBe(
      `${BASE}/document-files/123`,
    );
  });
});

describe('ENDPOINTS catalog', () => {
  it('exposes the real DMS endpoints', () => {
    expect(Object.keys(ENDPOINTS).sort()).toEqual([
      'getDocument',
      'getDocumentFile',
      'getInfo',
      'listDocuments',
      'listDomains',
      'listStructureItems',
    ]);
    for (const ep of Object.values(ENDPOINTS)) {
      expect(ep.method).toBe('GET');
      expect(ep.path.startsWith('/')).toBe(true);
    }
  });
});
