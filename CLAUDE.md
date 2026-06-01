# CLAUDE.md — BroCheck

> Workspace-wide conventions (language, git, build, architecture, testing, collaboration):
> [`c:\skripte\private\general stuff\CLAUDE.md`](../../private/general%20stuff/CLAUDE.md)

---

## Project overview

Checklist manager like DATEV Pro Check, but driven by **complex branching logic** —
yes/no decisions, conditional steps, and rule-based flows instead of flat lists.
Reads from the **DATEV Dokumentenablage**.

**Platform:** web (desktop browser) + local Node backend
**Language:** TypeScript
**Architecture:** npm-workspaces monorepo. A UI-free **logic engine** (`shared`) is the
core; a **Node/Express backend** (`server`) is the only component that talks to DATEV
(OAuth2 + mutual TLS — secrets must stay server-side); a **React/Vite SPA** (`app`)
renders the current node and dispatches answers back into the engine. No business logic
lives in the UI.

### Why a backend (not a pure SPA)

DATEV document access needs a confidential client: OAuth2 plus a client certificate
(DATEVconnect locally or `api.datev.de`). A browser cannot hold those secrets or present
an mTLS certificate, so DATEV access is proxied through `server/`. The browser only ever
calls our own `/api`.

---

## Project Directory

| File/Folder | Purpose |
|---|---|
| `package.json` | Root npm-workspaces manifest; aggregate scripts (`test`, `dev:*`, `build`, `build:exe`, `datev:check`) |
| `build.ps1` | Builds the single-file `dist/BroCheck.exe` (Node SEA): SPA + server bundle + embedded UI asset |
| `sea-config.json` | Node SEA config (main bundle + embedded `index.html` asset) |
| `.prettierrc.json` | Formatting config |
| `.gitignore` | Git ignore rules (incl. DATEV secrets `*.pem`/`*.p12`/`datev.config.json`, `dist/`, vendor spec) |
| `README.md` | Overview, architecture diagram, dev commands |
| `FEATURES_REQUIRED.md` | Critical user paths the audit validates end-to-end |
| `docs/data-model.html` | Self-contained data-model reference (regenerate when the model changes) |
| `shared/` | **Logic layer** — data model + branching engine. No UI, no I/O. |
| `shared/src/model.ts` | Types: `ChecklistTemplate`, `ChecklistNode` (task/decision/end), `Condition`, `ChecklistRun` |
| `shared/src/engine.ts` | Pure engine: `createRun`, `answerNode`, `resolveNext`, `evaluateCondition`, `getProgress`, `isComplete` |
| `shared/src/datev-model.ts` | DATEVconnect DMS entities: `DatevDocument`, `DatevDomain`/`DatevFolder`/`DatevRegister`, `DatevStructureItem`, `DatevInfo` (curated, UI-free) |
| `shared/src/index.ts` | Barrel export |
| `shared/tests/engine.test.ts` | Vitest suite: linear flow, branching, conditional skip, required tasks, cycles |
| `server/` | **Backend** — Express API; only component that reaches DATEVconnect |
| `server/src/index.ts` | Launcher: builds DATEV client from env + loads SPA, starts the server |
| `server/src/app.ts` | `createApp({datevClient, spaHtml})` factory: `/api/health`, mounts `/api/datev`, serves SPA when bundled |
| `server/src/spa.ts` | `loadSpaHtml()` — SEA embedded asset (exe) / disk (`node`) / null (dev) |
| `server/scripts/datev-smoketest.ts` | `datev:check` — CLI connectivity test against a live DATEVconnect |
| `server/src/datev/types.ts` | Injectable `Transport`, `DatevConfig` (optional creds), `DatevError`/`DatevAuthError`/`DatevLicenseError` |
| `server/src/datev/endpoints.ts` | **Data-driven** endpoint catalog (DMS v2) + `buildPath`/`buildUrl` |
| `server/src/datev/mapping.ts` | **Declarative** `FieldRule` sets (nested dot-paths + `arrayOf`) + `applyMapping`/`mapArray` |
| `server/src/datev/auth.ts` | `basicAuthHeader`/`authHeaderFor` — HTTP Basic (DATEVconnect) |
| `server/src/datev/client.ts` | `DatevClient` — getInfo/listDomains/listDocuments/getDocument/listStructureItems/getDocumentFile |
| `server/src/datev/transport.ts` | `createNodeTransport` — node:https (Basic), self-signed-TLS-tolerant; integration-only |
| `server/src/datev/sso-transport.ts` | `createCurlSsoTransport` — Windows SSO via `curl.exe --negotiate`; `parseCurlResponse` (pure, tested) |
| `server/src/datev/from-env.ts` | `datevClientFromEnv()` — builds the client + picks auth mode (sso/basic) |
| `server/src/datev/discovery.ts` | LAN discovery: `discoverDatevConnect()` + pure `hostsForIpv4`/`isDatevConnectInfoResponse` |
| `server/scripts/datev-discover.ts` | `datev:discover` — scans the /24 for a DATEVconnect server, prints DATEV_BASE_URL |
| `server/src/datev/index.ts` | DATEV barrel export |
| `server/src/routes/datev.ts` | `createDatevRouter` — `/api/datev/*` routes; 503/401/502 error mapping |
| `server/tests/` | Vitest: endpoints, mapping, auth, client, routes (fake transport/client) — 47 tests |
| `server/tests/datev.integration.test.ts` | Live DATEVconnect integration test; auto-skips unless `DATEV_*` env set |
| `app/` | **UI layer** — React/Vite SPA |
| `app/src/main.tsx` | React entry point |
| `app/src/App.tsx` | Renders current node, dispatches to `@brocheck/shared`; holds no rules |
| `app/src/DatevDocuments.tsx` | Logic-free panel: fetches `/api/datev/documents`, renders list, handles unconfigured 503 |
| `app/vite.config.ts` | Vite config; proxies `/api` → backend |
| `app/index.html` | SPA host page |
| `docs/document management-2.3.1.{yaml,json}` | Authoritative DATEVconnect DMS OpenAPI spec — source of truth for the interface. **Vendor doc; git-ignored, kept locally** (download from the DATEV developer portal) |
| `manual_tests/` | Human-tester instructions (see workspace convention) |

---

## Development Server Ports

| Server | Port |
|---|---|
| `app` (Vite UI) | 5178 |
| `server` (Express API) | 5179 |

The UI proxies `/api` to the backend, so open **http://localhost:5178** during development.
Per workspace rules, kill any process on a port before restarting, and ask before starting
a web server.

```bash
npm install
npm run test          # engine unit tests
npm run dev:server    # backend :5179
npm run dev:app       # UI :5178
```

---

## Data Model

The authoritative reference is [`docs/data-model.html`](docs/data-model.html) — a
self-contained page documenting every entity, the engine functions, the entity-relationship
map, and factory defaults. **Regenerate it from `shared/src/` whenever the model changes.**

---

## Dependency notes (deviation from pinned baseline)

The workspace baseline (`arbeitszeitplaner-versions.md`) pins `react 19.1.0` + `react-dom
^19.2.6` and `@vitejs/plugin-react ^4` — those are tuned for the **Expo / React Native**
ecosystem, where React Native is the renderer and `react-dom` is unused. BroCheck is a
**plain web SPA**, so:

- `react` and `react-dom` are kept at a **matching** `^19.2.6` — a mismatched pair breaks at
  runtime in the browser (react-dom calls react internals directly).
- `@vitejs/plugin-react` is `^6` because v4 does not support Vite 8 (the pinned Vite major).

These deviations are web-only and do not affect any Expo project.

## Architecture rules (project-specific)

- **All checklist logic stays in `shared/`** and must be covered by unit tests before a
  feature is considered done. The UI and server import it; they never re-implement rules.
- **All DATEV access stays in `server/src/datev/`.** The `app` package must never import
  DATEV code or hold credentials. Secrets are git-ignored.
- **Data-driven:** adding a checklist behaviour means adding template/condition data or a
  new `Condition` operator — not new control flow in the UI.

---

## Build & deploy to the DATEV workstation

BroCheck ships as **one self-contained Windows executable** built with Node's Single
Executable Application (SEA) feature — it runs **on the DATEV machine**, where it serves the
UI and reaches DATEVconnect at `localhost`.

```powershell
npm run build:exe          # → dist\BroCheck.exe (~90 MB, single file)
```

`build.ps1` steps: build the single-file SPA (`vite-plugin-singlefile`) → bundle the server
with esbuild (`dist\server.cjs`) → generate the SEA blob (embeds `index.html` as an asset) →
copy the Node runtime to `BroCheck.exe` → inject the blob with `postject`. The exe embeds the
UI; **no DATEV secrets are baked in** — they come from environment variables at launch.

**Deploy:** copy `dist\BroCheck.exe` to the DATEV workstation. With the smart defaults, the
localhost case needs only the base URL (⇒ SSO + self-signed trusted automatically):

```powershell
$env:DATEV_BASE_URL = "https://localhost:58452/datev/api/dms/v2"
.\BroCheck.exe                       # UI + API on http://localhost:5179 (override with $env:PORT)
```
(Use Basic instead by setting `DATEV_USER`/`DATEV_PASSWORD` (UPN); for a non-localhost host with a
self-signed cert, add `DATEV_ALLOW_SELF_SIGNED=true`.)

**Before deploying, validate connectivity** with the feasibility test (from source, on the
DATEV machine): `npm run datev:check` (exit 0 = reachable, 1 = call failed, 2 = not configured).
The same path is covered by `server/tests/datev.integration.test.ts` (runs under `npm test`
only when `DATEV_*` env is present).

> Notes: a fresh self-built exe is unsigned, so Windows SmartScreen may warn on first run
> (expected). In production the exe serves UI + API on a single origin (`5179`), so no Vite
> proxy is involved; the dev split (UI 5178 → API 5179) applies only to `npm run dev:*`.

## ⚠️ DATEV access policy — READ + APPEND-ONLY (hard invariant)

**Existing DATEV data must NEVER be changed or deleted. Only reading and saving NEW files
are permitted.** This is enforced structurally, not just by convention:

- `HttpMethod` is `'GET' | 'POST'` only — `PUT`/`PATCH`/`DELETE` are **not representable**.
- Each endpoint declares `effect: 'read' | 'create'` — there is no `'update'`/`'delete'`.
- `assertReadOrAppendOnly(descriptor)` runs before **every** request and throws
  `DatevImmutableError` on anything but a GET-read or POST-create. (`server/tests/endpoints.test.ts`
  proves destructive ops are rejected even if forced past the types.)

When adding endpoints later, the **only** permitted write is creating a NEW document/file
(`POST`, `effect:'create'`). Adding an update/delete is a policy violation by construction.

## DATEV target

BroCheck targets the **local DATEVconnect DMS API v2** (spec: `docs/document management-2.3.1.*`)
over `https://localhost:58452/datev/api/dms/v2`. The server offers **Negotiate, NTLM and Basic** (confirmed on the live install).

**Smart defaults (see `from-env.ts`):** a bare `DATEV_BASE_URL=https://localhost:58452/datev/api/dms/v2`
just works — no other env needed.
- **Auth:** explicit `DATEV_AUTH=sso|basic` wins; otherwise inferred — **credentials present
  (`DATEV_USER`) ⇒ Basic, none ⇒ SSO** (passwordless Windows user via `curl.exe --negotiate`).
  Basic credentials must be the **UPN** form (`user@domain.local`); the short logon name returns 404.
- **TLS:** explicit `DATEV_ALLOW_SELF_SIGNED=true|false` wins; otherwise the self-signed cert is
  **trusted only for a loopback host** (localhost/127.0.0.1/::1) and **strict for any LAN host**.

Without `DATEV_BASE_URL`, `/api/datev/*` returns 503 and the UI shows "nicht konfiguriert".

⚠️ **License blocker (current install):** authentication works, but the DMS component is **not
licensed** — `/info` returns *"No License found for component K0001928 … order DATEVconnect
Dokumentenmanagement (product 63218)"*. Until that license is activated in DATEV, every DMS
endpoint returns this; BroCheck surfaces it as `DatevLicenseError` → HTTP **402** → a clear
"Lizenz fehlt (Produkt 63218)" message in the UI. This is a DATEV purchase/admin action, not a
code change.

## Open / deferred items

- **DATEV interface reconciled to the real spec and unit-tested** (Basic auth, endpoints, nested
  mapping, client, `/api/datev` routes) against a fake transport/client. Still needed:
  **integration testing** of `createNodeTransport` against a live DATEVconnect, and confirming the
  `GET /documents` list response shape (array of `Document`) on a real instance.
- Binary download (`getDocumentFile`) returns body-as-text; a real download route should stream the
  octet-stream through the transport instead.
- Backend persistence is in-memory; no template store or run persistence yet.
- UI: checklist demo + a read-only DATEV document list. No template editor, and checklists are
  **not yet bound** to DATEV documents (next data-driven step: a node referencing a required doc).
- `docs/data-model.html` covers the checklist model + DATEVconnect DMS integration — keep in sync.

---

*Last updated: 2026-06-01 — initial project foundation.*
