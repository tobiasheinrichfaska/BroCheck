// Declarative mapping from DATEVconnect DMS wire JSON onto our domain entities.
// The transformation is DATA: a list of field rules. Rules support nested source
// paths ("folder.id") and nested arrays ("arrayOf"), so the DMS shapes map without
// per-field branching in the client.

import type {
  DatevDocument,
  DatevDomain,
  DatevFolder,
  DatevInfo,
  DatevRegister,
  DatevStructureItem,
} from '@brocheck/shared';
import { DatevError } from './types';

export interface FieldRule {
  /** Source key (dot-path allowed, e.g. "folder.id") in the raw DMS object. */
  from: string;
  /** Target field in the domain entity. */
  to: string;
  /** When true, a missing/null source value is an error. */
  required?: boolean;
  /** Value used when the source is absent/null (and not required). */
  default?: unknown;
  /** Map an array source with this nested rule set (mutually exclusive with transform). */
  arrayOf?: FieldRule[];
  /** Value transform for a present scalar (e.g. coerce to Number). */
  transform?: (value: unknown) => unknown;
}

function getPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc === null || acc === undefined) return undefined;
    return (acc as Record<string, unknown>)[key];
  }, obj);
}

/** Apply a rule set to one raw object, producing a typed domain entity. */
export function applyMapping<T>(raw: Record<string, unknown>, rules: FieldRule[]): T {
  const out: Record<string, unknown> = {};
  for (const rule of rules) {
    const value = getPath(raw, rule.from);
    if (value === undefined || value === null) {
      if (rule.required) {
        throw new DatevError(`Missing required field "${rule.from}" in DATEV response`);
      }
      if (rule.default !== undefined) out[rule.to] = rule.default;
      continue;
    }
    if (rule.arrayOf) {
      out[rule.to] = mapArray(value, rule.arrayOf);
    } else {
      out[rule.to] = rule.transform ? rule.transform(value) : value;
    }
  }
  return out as T;
}

/** Map a raw array with a rule set. */
export function mapArray<T>(raw: unknown, rules: FieldRule[]): T[] {
  if (!Array.isArray(raw)) {
    throw new DatevError('Expected an array in DATEV response');
  }
  return raw.map((item) => applyMapping<T>(item as Record<string, unknown>, rules));
}

const asString = (v: unknown): string => String(v);
const asNumber = (v: unknown): number => Number(v);
const asBoolean = (v: unknown): boolean => Boolean(v);

export const REGISTER_MAPPING: FieldRule[] = [
  { from: 'id', to: 'id', required: true, transform: asNumber },
  { from: 'name', to: 'name', transform: asString },
];

export const FOLDER_MAPPING: FieldRule[] = [
  { from: 'id', to: 'id', required: true, transform: asNumber },
  { from: 'name', to: 'name', transform: asString },
  { from: 'registers', to: 'registers', arrayOf: REGISTER_MAPPING },
];

export const DOMAIN_MAPPING: FieldRule[] = [
  { from: 'id', to: 'id', required: true, transform: asNumber },
  { from: 'name', to: 'name', transform: asString },
  { from: 'folders', to: 'folders', arrayOf: FOLDER_MAPPING },
];

export const DOCUMENT_MAPPING: FieldRule[] = [
  { from: 'id', to: 'id', required: true, transform: asString },
  { from: 'description', to: 'description', transform: asString },
  { from: 'extension', to: 'extension', transform: asString },
  { from: 'create_date_time', to: 'createDateTime', transform: asString },
  { from: 'change_date_time', to: 'changeDateTime', transform: asString },
  { from: 'domain.id', to: 'domainId', transform: asNumber },
  { from: 'domain.name', to: 'domainName', transform: asString },
  { from: 'folder.id', to: 'folderId', transform: asNumber },
  { from: 'folder.name', to: 'folderName', transform: asString },
  { from: 'register.id', to: 'registerId', transform: asNumber },
  { from: 'register.name', to: 'registerName', transform: asString },
  { from: 'note.text', to: 'note', transform: asString },
];

export const STRUCTURE_ITEM_MAPPING: FieldRule[] = [
  { from: 'id', to: 'id', transform: asNumber },
  { from: 'name', to: 'name', required: true, transform: asString },
  { from: 'type', to: 'type', required: true, transform: asNumber },
  { from: 'document_file_id', to: 'documentFileId', transform: asNumber },
  { from: 'document_link', to: 'documentLink', transform: asString },
];

const VERSION_MAPPING: FieldRule[] = [
  { from: 'name', to: 'name', transform: asString },
  { from: 'number', to: 'number', transform: asString },
];

export const INFO_MAPPING: FieldRule[] = [
  { from: 'environment', to: 'environment', transform: asString },
  { from: 'data_path', to: 'dataPath', transform: asString },
  { from: 'is_client_installed', to: 'isClientInstalled', transform: asBoolean },
  { from: 'versions', to: 'versions', arrayOf: VERSION_MAPPING },
];

export type { DatevDocument, DatevDomain, DatevFolder, DatevInfo, DatevRegister, DatevStructureItem };
