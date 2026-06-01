// DATEV domain entities — the typed contract the DATEV interface produces and the
// UI renders. UI-free, no secrets, no I/O. The actual API client (OAuth2 + mTLS)
// lives in server/src/datev and maps the DATEV wire format onto these shapes.

/** A DATEV client/mandate (Mandant) under a tax consultant (Berater). */
export interface DatevMandant {
  id: string;
  name: string;
  /** Beraternummer. */
  consultantNumber?: string;
  /** Mandantennummer. */
  clientNumber?: string;
}

/** A folder within the Dokumentenablage. May nest via parentFolderId. */
export interface DatevFolder {
  id: string;
  name: string;
  mandantId: string;
  parentFolderId?: string;
}

/** A document stored in the Dokumentenablage. */
export interface DatevDocument {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  /** ISO 8601 timestamp. */
  createdAt: string;
  folderId: string;
}
