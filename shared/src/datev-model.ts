// DATEV domain entities — a curated projection of the DATEVconnect DMS API v2 onto
// the fields BroCheck actually needs. UI-free, no secrets, no I/O. The server maps the
// DMS wire JSON (snake_case, ~60 document fields) onto these shapes.
//
// Source of truth: docs/document management-2.3.1.(yaml|json) (DATEVconnect, localhost).

/** A document's metadata. In DMS there is no single "name": the human label is
 *  `description` and the file type is `extension`; the binary is fetched separately
 *  via its structure items → document_file_id. */
export interface DatevDocument {
  /** DMS document GUID. */
  id: string;
  description?: string;
  /** File extension, e.g. "pdf". */
  extension?: string;
  createDateTime?: string;
  changeDateTime?: string;
  /** Filing location (Ablage): domain → folder → register. */
  domainId?: number;
  domainName?: string;
  folderId?: number;
  folderName?: string;
  registerId?: number;
  registerName?: string;
  note?: string;
}

/** A register (Register) — the innermost level of the filing structure. */
export interface DatevRegister {
  id: number;
  name?: string;
}

/** A folder (Ordner) containing registers. */
export interface DatevFolder {
  id: number;
  name?: string;
  registers?: DatevRegister[];
}

/** A domain (Bestand) containing folders — the top of the Dokumentenablage tree. */
export interface DatevDomain {
  id: number;
  name?: string;
  folders?: DatevFolder[];
}

/** An item in a document's structure; carries the downloadable file reference. */
export interface DatevStructureItem {
  id?: number;
  name: string;
  /** Numeric structure-item type as defined by DMS. */
  type: number;
  /** Id used with GET /document-files/{id} to fetch the binary. */
  documentFileId?: number;
  documentLink?: string;
}

/** Installed DMS application info (GET /info). */
export interface DatevInfo {
  environment?: string;
  dataPath?: string;
  isClientInstalled?: boolean;
  versions?: { name?: string; number?: string }[];
}
