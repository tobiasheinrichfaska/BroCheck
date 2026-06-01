// DATEV Dokumentenablage access lives here — and ONLY here. The browser UI never
// talks to DATEV directly: DATEV requires a confidential client (OAuth2) and, for
// DATEVconnect / cloud APIs, mutual TLS with a client certificate. Those secrets
// must stay server-side, which is the whole reason BroCheck has a backend.
//
// This is a typed placeholder describing the intended integration. Fill in once
// credentials and the target endpoint (local DATEVconnect vs. api.datev.de) are
// decided. Do NOT move any of this into the `app` package.

export interface DatevConfig {
  /** Base URL: local DATEVconnect (e.g. https://localhost:58452) or https://api.datev.de. */
  baseUrl: string;
  /** OAuth2 client credentials (confidential client). */
  clientId: string;
  clientSecret: string;
  /** Paths to the mutual-TLS client certificate + key (PEM). */
  clientCertPath?: string;
  clientKeyPath?: string;
}

export interface DatevDocument {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string;
}

export class DatevClient {
  constructor(private readonly config: DatevConfig) {}

  /** TODO: implement OAuth2 token acquisition (+ mTLS agent) before any request. */
  async authenticate(): Promise<void> {
    throw new Error('DatevClient.authenticate not implemented yet');
  }

  /** TODO: list documents from the Dokumentenablage for a given mandant/folder. */
  async listDocuments(_folderId: string): Promise<DatevDocument[]> {
    throw new Error('DatevClient.listDocuments not implemented yet');
  }
}
