// DATEV Dokumentenablage client. This is the ONLY component that talks to DATEV.
// It is generic over the data-driven endpoint catalog and mapping rules: a request
// is descriptor + params, a response is JSON run through a declarative rule set.
//
// All I/O is injected (transport, clock), so every behaviour below is unit-tested
// with a fake transport — no real network, no real certificate.

import type { DatevDocument, DatevFolder, DatevMandant } from '@brocheck/shared';
import { TokenManager } from './auth';
import {
  buildUrl,
  ENDPOINTS,
  type EndpointDescriptor,
} from './endpoints';
import {
  DOCUMENT_MAPPING,
  FOLDER_MAPPING,
  MANDANT_MAPPING,
  mapArray,
  applyMapping,
} from './mapping';
import { DatevAuthError, DatevError, type Clock, type DatevConfig, type Transport } from './types';

export interface DatevClientDeps {
  transport: Transport;
  clock?: Clock;
  tokens?: TokenManager;
}

export class DatevClient {
  private readonly transport: Transport;
  private readonly tokens: TokenManager;

  constructor(
    private readonly config: DatevConfig,
    deps: DatevClientDeps,
  ) {
    this.transport = deps.transport;
    const clock = deps.clock ?? (() => Date.now());
    this.tokens = deps.tokens ?? new TokenManager(config, deps.transport, clock);
  }

  /** Authenticated GET/POST against a descriptor, returning the raw response text. */
  private async request(
    descriptor: EndpointDescriptor,
    params: Record<string, string> = {},
    query: Record<string, string | number | undefined> = {},
  ): Promise<string> {
    const token = await this.tokens.getToken();
    const res = await this.transport({
      method: descriptor.method,
      url: buildUrl(this.config.baseUrl, descriptor, params, query),
      headers: {
        Authorization: `${token.tokenType} ${token.accessToken}`,
        Accept: 'application/json',
      },
    });

    if (res.status === 401) {
      // Token likely stale/revoked — drop it so the next call re-authenticates.
      this.tokens.invalidate();
      throw new DatevAuthError(`Unauthorized on ${descriptor.name}`, 401, res.text);
    }
    if (res.status >= 400) {
      throw new DatevError(`DATEV ${descriptor.name} failed (${res.status})`, res.status, res.text);
    }
    return res.text;
  }

  private parseJson(text: string, endpointName: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      throw new DatevError(`Invalid JSON from DATEV ${endpointName}`, undefined, text);
    }
  }

  async listMandanten(): Promise<DatevMandant[]> {
    const text = await this.request(ENDPOINTS.listMandanten);
    return mapArray<DatevMandant>(this.parseJson(text, 'listMandanten'), MANDANT_MAPPING);
  }

  async listFolders(mandantId: string): Promise<DatevFolder[]> {
    const text = await this.request(ENDPOINTS.listFolders, { mandantId });
    return mapArray<DatevFolder>(this.parseJson(text, 'listFolders'), FOLDER_MAPPING);
  }

  async listDocuments(folderId: string): Promise<DatevDocument[]> {
    const text = await this.request(ENDPOINTS.listDocuments, { folderId });
    return mapArray<DatevDocument>(this.parseJson(text, 'listDocuments'), DOCUMENT_MAPPING);
  }

  async getDocument(documentId: string): Promise<DatevDocument> {
    const text = await this.request(ENDPOINTS.getDocument, { documentId });
    return applyMapping<DatevDocument>(
      this.parseJson(text, 'getDocument') as Record<string, unknown>,
      DOCUMENT_MAPPING,
    );
  }
}
