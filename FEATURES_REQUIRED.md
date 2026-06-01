# Critical User Paths — BroCheck

**Purpose:** Core workflows that must not break. Audit validates these end-to-end.

## Checklist engine (logic layer)

- [x] **Start a run** — `createRun` positions a run at the template's start node.
- [x] **Answer a task** — completing a task advances to its `next` node.
- [x] **Branch on a decision** — choosing an option jumps to that option's target node.
- [x] **Conditional skip** — a node with a false `showIf` is skipped automatically.
- [x] **Required tasks** — a required task cannot be skipped with a falsy value.
- [x] **Completion** — reaching an `end` node marks the run completed.

| Path | Impact | Audit Check |
|---|---|---|
| Start → answer → branch → end | The whole point of the tool | `shared` unit tests cover linear, branch, skip, completion |
| Conditional node visibility | Wrong steps shown = wrong checklist | `evaluateCondition` + `resolveNext` tested |

## DATEV integration (server layer) — DATEVconnect DMS API v2

- [x] **Basic auth** — `Authorization: Basic <base64(user:pass)>` header is built from config.
  *(unit-tested in `server/tests/auth.test.ts`)*
- [x] **Data-driven requests** — endpoint descriptors + declarative field-rule mapping (nested
  dot-paths + `arrayOf`) turn DMS JSON into typed `DatevDocument`/`DatevDomain`/`DatevStructureItem`.
  *(unit-tested)*
- [x] **Client methods** — `getInfo`, `listDomains`, `listDocuments`, `getDocument`,
  `listStructureItems`, `getDocumentFile` hit the right DMS URLs and map responses; errors raise
  `DatevError`/`DatevAuthError`. *(unit-tested in `server/tests/client.test.ts`)*
- [x] **/api routes** — `/api/datev/*` exposes the client; 503 when unconfigured, 401 on auth
  failure, 502 on upstream DMS errors. *(unit-tested in `server/tests/routes.test.ts`)*
- [x] **UI lists documents** — `DatevDocuments` fetches `/api/datev/documents` and renders, showing
  a clear "not configured" state.
- [ ] **Live DATEVconnect handshake** — `createNodeTransport` reaches a real localhost DATEVconnect.
  *(integration test only — needs a DATEVconnect install + credentials)*

| Path | Impact | Audit Check |
|---|---|---|
| Browser never holds DATEV credentials | Security: the DMS Basic password stays server-side | DATEV code lives only in `server/src/datev/` + `routes/datev.ts`; `app` only imports `DatevDocument` types and calls `/api/datev` |
| Unconfigured DATEV degrades gracefully | No crash when creds absent | routes return 503; UI shows "nicht konfiguriert" (`routes.test.ts`) |

## UI (app layer)

- [ ] **Render current node** — UI shows the current task/decision and dispatches answers to the engine.
- [ ] **No console errors on load** — app mounts cleanly.

| Path | Impact | Audit Check |
|---|---|---|
| UI holds no business logic | Architecture: logic/UI separation | `app` only imports from `@brocheck/shared`; no rules inline |
