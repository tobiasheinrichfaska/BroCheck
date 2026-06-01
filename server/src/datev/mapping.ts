// Declarative mapping from the DATEV wire JSON onto our domain entities.
// The transformation is DATA (a list of field rules), so onboarding a new field or
// renaming a DATEV key is a data edit, not a code change. The client never branches
// per-field; it just applies the relevant rule set.

import type { DatevDocument, DatevFolder, DatevMandant } from '@brocheck/shared';
import { DatevError } from './types';

export interface FieldRule {
  /** Source key in the raw DATEV object. */
  from: string;
  /** Target field in the domain entity. */
  to: string;
  /** When true, a missing/null source value is an error. */
  required?: boolean;
  /** Value used when the source is absent/null (and not required). */
  default?: unknown;
  /** Optional value transform (e.g. coerce to Number). Receives the present raw value. */
  transform?: (value: unknown) => unknown;
}

/** Apply a rule set to one raw object, producing a typed domain entity. */
export function applyMapping<T>(raw: Record<string, unknown>, rules: FieldRule[]): T {
  const out: Record<string, unknown> = {};
  for (const rule of rules) {
    const value = raw[rule.from];
    if (value === undefined || value === null) {
      if (rule.required) {
        throw new DatevError(`Missing required field "${rule.from}" in DATEV response`);
      }
      if (rule.default !== undefined) out[rule.to] = rule.default;
      continue; // otherwise optional + absent → omit
    }
    out[rule.to] = rule.transform ? rule.transform(value) : value;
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

export const MANDANT_MAPPING: FieldRule[] = [
  { from: 'id', to: 'id', required: true, transform: asString },
  { from: 'name', to: 'name', required: true, transform: asString },
  { from: 'consultant_number', to: 'consultantNumber', transform: asString },
  { from: 'client_number', to: 'clientNumber', transform: asString },
];

export const FOLDER_MAPPING: FieldRule[] = [
  { from: 'id', to: 'id', required: true, transform: asString },
  { from: 'name', to: 'name', required: true, transform: asString },
  { from: 'client_id', to: 'mandantId', required: true, transform: asString },
  { from: 'parent_id', to: 'parentFolderId', transform: asString },
];

export const DOCUMENT_MAPPING: FieldRule[] = [
  { from: 'id', to: 'id', required: true, transform: asString },
  { from: 'name', to: 'name', required: true, transform: asString },
  { from: 'mime_type', to: 'mimeType', default: 'application/octet-stream', transform: asString },
  { from: 'size', to: 'sizeBytes', transform: asNumber },
  { from: 'created_at', to: 'createdAt', required: true, transform: asString },
  { from: 'folder_id', to: 'folderId', required: true, transform: asString },
];

// Re-export the target types so callers can name them alongside the rule sets.
export type { DatevDocument, DatevFolder, DatevMandant };
