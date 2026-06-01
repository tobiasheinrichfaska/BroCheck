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

- [x] **Auth: Windows SSO + Basic** — SSO (`DATEV_AUTH=sso`) authenticates as the current Windows
  user via `curl.exe --negotiate` (no stored creds; server offers Negotiate/NTLM/Basic). Basic
  builds `Authorization: Basic <base64(UPN:pass)>`. *(auth + SSO-parser unit tests; client asserts
  no auth header in SSO mode)*
- [x] **License-aware errors** — a "No License / K0001928 / 63218" envelope (200 or 4xx) becomes
  `DatevLicenseError` → route 402 → UI shows "Lizenz fehlt (Produkt 63218)". *(client + route tests)*
- [x] **READ + APPEND-ONLY invariant** — existing DATEV data is never changed/deleted. `HttpMethod`
  excludes PUT/DELETE; endpoints are `read`|`create`; `assertReadOrAppendOnly` guards every request.
  *(endpoints test rejects destructive ops even when forced past the types)*
- [x] **LAN discovery** — `datev:discover` / `GET /api/datev/discover` scan the /24 for a DATEVconnect
  server and confirm it by fingerprint. *(pure fingerprint + subnet enumeration unit-tested)*

| Path | Impact | Audit Check |
|---|---|---|
| No code path can mutate/delete DATEV data | Hard client requirement | Types + `assertReadOrAppendOnly` + test; no `update`/`delete` effect exists |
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
