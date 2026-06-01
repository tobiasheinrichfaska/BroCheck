import { describe, it, expect } from 'vitest';
import {
  applyMapping,
  mapArray,
  DOCUMENT_MAPPING,
  FOLDER_MAPPING,
  MANDANT_MAPPING,
  type FieldRule,
} from '../src/datev/mapping';
import type { DatevDocument, DatevFolder, DatevMandant } from '@brocheck/shared';
import { DatevError } from '../src/datev/types';

describe('applyMapping', () => {
  const rules: FieldRule[] = [
    { from: 'a', to: 'x', required: true, transform: String },
    { from: 'b', to: 'y', transform: Number },
    { from: 'c', to: 'z' },
  ];

  it('maps fields and applies transforms', () => {
    const out = applyMapping<{ x: string; y: number; z: unknown }>(
      { a: 123, b: '45', c: true },
      rules,
    );
    expect(out).toEqual({ x: '123', y: 45, z: true });
  });

  it('omits optional fields when absent', () => {
    const out = applyMapping<Record<string, unknown>>({ a: 'only' }, rules);
    expect(out).toEqual({ x: 'only' });
    expect('y' in out).toBe(false);
  });

  it('treats null optional values as absent', () => {
    const out = applyMapping<Record<string, unknown>>({ a: 'v', b: null }, rules);
    expect('y' in out).toBe(false);
  });

  it('throws when a required field is missing', () => {
    expect(() => applyMapping({}, rules)).toThrow(DatevError);
    expect(() => applyMapping({}, rules)).toThrow(/Missing required field "a"/);
  });

  it('throws when a required field is null', () => {
    expect(() => applyMapping({ a: null }, rules)).toThrow(/Missing required field "a"/);
  });

  it('uses default for an absent optional field instead of the transform', () => {
    const withDefault: FieldRule[] = [
      { from: 'a', to: 'x', required: true, transform: String },
      { from: 'm', to: 'mime', default: 'application/octet-stream', transform: String },
    ];
    expect(applyMapping<{ x: string; mime: string }>({ a: 1 }, withDefault)).toEqual({
      x: '1',
      mime: 'application/octet-stream',
    });
    // when present, the transform applies and the default is ignored
    expect(applyMapping<{ x: string; mime: string }>({ a: 1, m: 5 }, withDefault).mime).toBe('5');
  });
});

describe('mapArray', () => {
  it('maps each element', () => {
    const out = mapArray<{ x: string }>(
      [{ a: 1 }, { a: 2 }],
      [{ from: 'a', to: 'x', required: true, transform: String }],
    );
    expect(out).toEqual([{ x: '1' }, { x: '2' }]);
  });

  it('throws on a non-array', () => {
    expect(() => mapArray({}, [])).toThrow(/Expected an array/);
  });
});

describe('domain mappings', () => {
  it('maps a DATEV document, defaulting mime type and coercing size', () => {
    const doc = applyMapping<DatevDocument>(
      { id: 7, name: 'Bilanz.pdf', size: '20480', created_at: '2026-01-02T10:00:00Z', folder_id: 'F1' },
      DOCUMENT_MAPPING,
    );
    expect(doc).toEqual({
      id: '7',
      name: 'Bilanz.pdf',
      mimeType: 'application/octet-stream', // mime_type absent → default
      sizeBytes: 20480,
      createdAt: '2026-01-02T10:00:00Z',
      folderId: 'F1',
    });
  });

  it('maps a folder with an optional parent', () => {
    const folder = applyMapping<DatevFolder>(
      { id: 'F2', name: 'Steuern', client_id: 'M1', parent_id: 'F1' },
      FOLDER_MAPPING,
    );
    expect(folder).toEqual({ id: 'F2', name: 'Steuern', mandantId: 'M1', parentFolderId: 'F1' });
  });

  it('maps a mandant without optional numbers', () => {
    const m = applyMapping<DatevMandant>({ id: 'M1', name: 'Acme GmbH' }, MANDANT_MAPPING);
    expect(m).toEqual({ id: 'M1', name: 'Acme GmbH' });
  });
});
