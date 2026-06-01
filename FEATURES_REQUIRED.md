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

## DATEV integration (server layer)

- [x] **OAuth2 token handling** — client-credentials token is fetched, cached, and refreshed before
  expiry; a 401 invalidates the cache. *(unit-tested in `server/tests/auth.test.ts`)*
- [x] **Data-driven requests** — endpoint descriptors + declarative field-rule mapping turn DATEV
  JSON into typed `DatevDocument`/`DatevFolder`/`DatevMandant`. *(unit-tested)*
- [x] **Client methods** — `listMandanten`, `listFolders`, `listDocuments`, `getDocument` send a
  bearer token to the right URL and map responses; errors raise `DatevError`/`DatevAuthError`.
  *(unit-tested in `server/tests/client.test.ts`)*
- [ ] **Live mTLS handshake** — `createNodeTransport` authenticates against a real DATEV endpoint.
  *(integration test only — needs credentials)*
- [ ] **`/api` exposure** — UI can list documents through the backend. *(routes not built yet)*

| Path | Impact | Audit Check |
|---|---|---|
| Browser never holds DATEV secrets | Security: secrets must stay server-side | DATEV code lives only in `server/src/datev/`; `app` must not import it; all I/O injected |
| Token reused across calls | Avoids hammering the token endpoint | `client.test.ts` asserts the token endpoint is hit once for multiple calls |

## UI (app layer)

- [ ] **Render current node** — UI shows the current task/decision and dispatches answers to the engine.
- [ ] **No console errors on load** — app mounts cleanly.

| Path | Impact | Audit Check |
|---|---|---|
| UI holds no business logic | Architecture: logic/UI separation | `app` only imports from `@brocheck/shared`; no rules inline |
