import { describe, it, expect } from 'vitest';
import {
  applyMapping,
  mapArray,
  DOCUMENT_MAPPING,
  DOMAIN_MAPPING,
  STRUCTURE_ITEM_MAPPING,
  type FieldRule,
} from '../src/datev/mapping';
import type { DatevDocument, DatevDomain, DatevStructureItem } from '@brocheck/shared';
import { DatevError } from '../src/datev/types';

describe('applyMapping core', () => {
  const rules: FieldRule[] = [
    { from: 'a', to: 'x', required: true, transform: String },
    { from: 'b', to: 'y', transform: Number },
    { from: 'c', to: 'z' },
  ];

  it('maps fields and applies transforms', () => {
    expect(applyMapping({ a: 1, b: '2', c: true }, rules)).toEqual({ x: '1', y: 2, z: true });
  });

  it('omits absent/null optional fields', () => {
    expect(applyMapping({ a: 'v', b: null }, rules)).toEqual({ x: 'v' });
  });

  it('throws on a missing required field', () => {
    expect(() => applyMapping({}, rules)).toThrow(DatevError);
    expect(() => applyMapping({}, rules)).toThrow(/Missing required field "a"/);
  });

  it('reads nested dot-path sources', () => {
    const r: FieldRule[] = [{ from: 'folder.id', to: 'folderId', transform: Number }];
    expect(applyMapping({ folder: { id: '7' } }, r)).toEqual({ folderId: 7 });
  });

  it('treats a missing nested path as absent (not a crash)', () => {
    const r: FieldRule[] = [{ from: 'folder.id', to: 'folderId', transform: Number }];
    expect(applyMapping({}, r)).toEqual({});
  });

  it('uses default when the source is absent', () => {
    const r: FieldRule[] = [{ from: 'm', to: 'mime', default: 'x', transform: String }];
    expect(applyMapping({}, r)).toEqual({ mime: 'x' });
    expect(applyMapping({ m: 5 }, r)).toEqual({ mime: '5' });
  });

  it('maps nested arrays via arrayOf', () => {
    const r: FieldRule[] = [
      { from: 'items', to: 'items', arrayOf: [{ from: 'id', to: 'id', required: true, transform: Number }] },
    ];
    expect(applyMapping({ items: [{ id: '1' }, { id: '2' }] }, r)).toEqual({ items: [{ id: 1 }, { id: 2 }] });
  });
});

describe('mapArray', () => {
  it('throws on a non-array', () => {
    expect(() => mapArray({}, [])).toThrow(/Expected an array/);
  });
});

describe('DMS domain mappings', () => {
  it('maps a document with nested folder/register/domain/note', () => {
    const doc = applyMapping<DatevDocument>(
      {
        id: 'A1B2',
        description: 'Bilanz 2025',
        extension: 'pdf',
        create_date_time: '2026-01-02T10:00:00Z',
        change_date_time: '2026-02-02T10:00:00Z',
        domain: { id: 1, name: 'Bestand' },
        folder: { id: 10, name: 'Steuern' },
        register: { id: 100, name: 'USt' },
        note: { text: 'geprüft', popup: false },
      },
      DOCUMENT_MAPPING,
    );
    expect(doc).toEqual({
      id: 'A1B2',
      description: 'Bilanz 2025',
      extension: 'pdf',
      createDateTime: '2026-01-02T10:00:00Z',
      changeDateTime: '2026-02-02T10:00:00Z',
      domainId: 1,
      domainName: 'Bestand',
      folderId: 10,
      folderName: 'Steuern',
      registerId: 100,
      registerName: 'USt',
      note: 'geprüft',
    });
  });

  it('maps a document with only the required id', () => {
    expect(applyMapping<DatevDocument>({ id: 'X' }, DOCUMENT_MAPPING)).toEqual({ id: 'X' });
  });

  it('throws when a document has no id', () => {
    expect(() => applyMapping({ description: 'x' }, DOCUMENT_MAPPING)).toThrow(/Missing required field "id"/);
  });

  it('maps a domain tree (folders → registers)', () => {
    const domain = applyMapping<DatevDomain>(
      {
        id: 1,
        name: 'Bestand',
        folders: [
          { id: 10, name: 'Steuern', registers: [{ id: 100, name: 'USt' }, { id: 101, name: 'ESt' }] },
          { id: 11, name: 'Jahresabschluss', registers: [] },
        ],
      },
      DOMAIN_MAPPING,
    );
    expect(domain).toEqual({
      id: 1,
      name: 'Bestand',
      folders: [
        { id: 10, name: 'Steuern', registers: [{ id: 100, name: 'USt' }, { id: 101, name: 'ESt' }] },
        { id: 11, name: 'Jahresabschluss', registers: [] },
      ],
    });
  });

  it('maps a structure item (required name + type)', () => {
    const item = applyMapping<DatevStructureItem>(
      { id: 5, name: 'Seite 1', type: 2, document_file_id: 999, document_link: 'lnk' },
      STRUCTURE_ITEM_MAPPING,
    );
    expect(item).toEqual({ id: 5, name: 'Seite 1', type: 2, documentFileId: 999, documentLink: 'lnk' });
  });

  it('throws when a structure item lacks name/type', () => {
    expect(() => applyMapping({ id: 1 }, STRUCTURE_ITEM_MAPPING)).toThrow(/Missing required field/);
  });
});
