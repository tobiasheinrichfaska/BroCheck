// DATEVconnect DMS client. The ONLY component that talks to DATEVconnect. Generic
// over the data-driven endpoint catalog and mapping rules; all I/O is injected, so
// every behaviour is unit-tested with a fake transport (no network, no DATEVconnect).

import type {
  DatevDocument,
  DatevDomain,
  DatevInfo,
  DatevStructureItem,
} from '@brocheck/shared';
import { authHeaderFor } from './auth';
import { buildUrl, ENDPOINTS, type EndpointDescriptor } from './endpoints';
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

export class DatevClient {
  private readonly transport: Transport;
  private readonly authHeader: string;

  constructor(
    private readonly config: DatevConfig,
    deps: DatevClientDeps,
  ) {
    this.transport = deps.transport;
    this.authHeader = authHeaderFor(config);
  }

  private async send(
    descriptor: EndpointDescriptor,
    params: Record<string, string> = {},
    query: Record<string, string | number | undefined> = {},
    accept = 'application/json',
  ): Promise<HttpResponse> {
    const res = await this.transport({
      method: descriptor.method,
      url: buildUrl(this.config.baseUrl, descriptor, params, query),
      headers: { Authorization: this.authHeader, Accept: accept },
    });
    if (res.status === 401) {
      throw new DatevAuthError(`Unauthorized on ${descriptor.name}`, 401, res.text);
    }
    if (res.status >= 400) {
      throw new DatevError(`DATEV ${descriptor.name} failed (${res.status})`, res.status, res.text);
    }
    return res;
  }

  private json(res: HttpResponse, endpointName: string): unknown {
    try {
      return JSON.parse(res.text);
    } catch {
      throw new DatevError(`Invalid JSON from DATEV ${endpointName}`, undefined, res.text);
    }
  }

  async getInfo(): Promise<DatevInfo> {
    const res = await this.send(ENDPOINTS.getInfo);
    return applyMapping<DatevInfo>(
      this.json(res, 'getInfo') as Record<string, unknown>,
      INFO_MAPPING,
    );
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
