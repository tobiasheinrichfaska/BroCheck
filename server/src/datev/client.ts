// DATEVconnect DMS client. The ONLY component that talks to DATEVconnect. Generic
// over the data-driven endpoint catalog and mapping rules; all I/O is injected, so
// every behaviour is unit-tested with a fake transport (no network, no DATEVconnect).
//
// Auth is handled outside the client logic: for Basic, a header is attached here when
// credentials are present; for Windows SSO the (credential-less) curl transport does it.

import type {
  DatevDocument,
  DatevDomain,
  DatevInfo,
  DatevStructureItem,
} from '@brocheck/shared';
import { basicAuthHeader } from './auth';
import { assertReadOrAppendOnly, buildUrl, ENDPOINTS, type EndpointDescriptor } from './endpoints';
import {
  applyMapping,
  mapArray,
  DOCUMENT_MAPPING,
  DOMAIN_MAPPING,
  INFO_MAPPING,
  STRUCTURE_ITEM_MAPPING,
} from './mapping';
import {
  DatevAuthError,
  DatevError,
  DatevLicenseError,
  type DatevConfig,
  type HttpResponse,
  type Transport,
} from './types';

export interface DatevClientDeps {
  transport: Transport;
}

export interface DatevFileContent {
  contentType: string;
  /** Raw body text. Binary streaming is handled by the route via the transport directly. */
  body: string;
}

export interface ListDocumentsOptions {
  /** DMS OData-style filter expression. */
  filter?: string;
  top?: number;
  skip?: number;
}

/** Shape of the DMS error envelope (components.schemas.Error). */
interface DatevErrorEnvelope {
  error?: string;
  error_description?: string;
  request_id?: string;
}

function isErrorEnvelope(value: unknown): value is DatevErrorEnvelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    (typeof (value as DatevErrorEnvelope).error_description === 'string' ||
      typeof (value as DatevErrorEnvelope).error === 'string')
  );
}

/** Turn a DMS error (envelope text + status) into the most specific error type. */
function errorFromBody(text: string, status: number | undefined, endpointName: string): DatevError {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return new DatevError(`DATEV ${endpointName} failed (${status ?? '?'})`, status, text);
  }
  if (isErrorEnvelope(parsed)) {
    const desc = parsed.error_description ?? parsed.error ?? `DATEV ${endpointName} failed`;
    // "No License found for component K0001928 ... product number 63218 ..."
    if (/lizenz|license/i.test(desc) || /\bK0001928\b/.test(desc) || /\b63218\b/.test(desc)) {
      return new DatevLicenseError(desc, status, text);
    }
    return new DatevError(desc, status, text);
  }
  return new DatevError(`DATEV ${endpointName} failed (${status ?? '?'})`, status, text);
}

export class DatevClient {
  private readonly transport: Transport;
  /** Basic auth header, or null for SSO (transport authenticates the Windows user). */
  private readonly authHeader: string | null;

  constructor(
    private readonly config: DatevConfig,
    deps: DatevClientDeps,
  ) {
    this.transport = deps.transport;
    this.authHeader =
      config.username && config.password ? basicAuthHeader(config.username, config.password) : null;
  }

  private async send(
    descriptor: EndpointDescriptor,
    params: Record<string, string> = {},
    query: Record<string, string | number | undefined> = {},
    accept = 'application/json',
  ): Promise<HttpResponse> {
    // Tripwire: never let a request change or delete DATEV data (read + append-only).
    assertReadOrAppendOnly(descriptor);

    const headers: Record<string, string> = { Accept: accept };
    if (this.authHeader) headers.Authorization = this.authHeader;

    const res = await this.transport({
      method: descriptor.method,
      url: buildUrl(this.config.baseUrl, descriptor, params, query),
      headers,
    });

    if (res.status === 401) {
      throw new DatevAuthError(`Unauthorized on ${descriptor.name}`, 401, res.text);
    }
    if (res.status >= 400) {
      throw errorFromBody(res.text, res.status, descriptor.name);
    }
    return res;
  }

  /** Parse a 2xx JSON body, but first reject a DMS error envelope returned with a 2xx
   *  status (DATEVconnect reports e.g. a missing license this way). */
  private json(res: HttpResponse, endpointName: string): unknown {
    let parsed: unknown;
    try {
      parsed = JSON.parse(res.text);
    } catch {
      throw new DatevError(`Invalid JSON from DATEV ${endpointName}`, res.status, res.text);
    }
    if (isErrorEnvelope(parsed)) {
      throw errorFromBody(res.text, res.status, endpointName);
    }
    return parsed;
  }

  async getInfo(): Promise<DatevInfo> {
    const res = await this.send(ENDPOINTS.getInfo);
    return applyMapping<DatevInfo>(this.json(res, 'getInfo') as Record<string, unknown>, INFO_MAPPING);
  }

  async listDomains(filter?: string): Promise<DatevDomain[]> {
    const res = await this.send(ENDPOINTS.listDomains, {}, { filter });
    return mapArray<DatevDomain>(this.json(res, 'listDomains'), DOMAIN_MAPPING);
  }

  async listDocuments(options: ListDocumentsOptions = {}): Promise<DatevDocument[]> {
    const res = await this.send(ENDPOINTS.listDocuments, {}, { ...options });
    return mapArray<DatevDocument>(this.json(res, 'listDocuments'), DOCUMENT_MAPPING);
  }

  async getDocument(id: string): Promise<DatevDocument> {
    const res = await this.send(ENDPOINTS.getDocument, { id });
    return applyMapping<DatevDocument>(
      this.json(res, 'getDocument') as Record<string, unknown>,
      DOCUMENT_MAPPING,
    );
  }

  async listStructureItems(documentId: string): Promise<DatevStructureItem[]> {
    const res = await this.send(ENDPOINTS.listStructureItems, { id: documentId });
    return mapArray<DatevStructureItem>(this.json(res, 'listStructureItems'), STRUCTURE_ITEM_MAPPING);
  }

  /** Fetch a document file's content. Returns the body + content type; the /api route
   *  streams binaries directly via the transport for real downloads. */
  async getDocumentFile(documentFileId: string): Promise<DatevFileContent> {
    const res = await this.send(
      ENDPOINTS.getDocumentFile,
      { documentFileId },
      {},
      'application/octet-stream',
    );
    return {
      contentType: res.headers['content-type'] ?? 'application/octet-stream',
      body: res.text,
    };
  }
}
