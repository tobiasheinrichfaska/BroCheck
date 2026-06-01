# BroCheck

A checklist manager in the spirit of **DATEV Pro Check**, but built around **complex,
branching logic** — yes/no decisions, conditional steps, and rule-driven flows rather
than flat tick-box lists. Designed to read from the **DATEV Dokumentenablage**.

## Why a backend?

DATEV document access requires a **confidential client**: OAuth2 plus mutual TLS with a
client certificate (DATEVconnect locally, or `api.datev.de` in the cloud). Those secrets
cannot live in browser-delivered JavaScript, so BroCheck is split:

```
DATEV  ⇄ (OAuth2 / mTLS)  ⇄  server (Node)  ⇄ (/api)  ⇄  app (React/Vite, UI only)
                                  │
                            shared (checklist logic engine — UI-free, fully tested)
```

## Packages

| Package | Role |
|---|---|
| `shared/` | Data model + branching logic engine. No UI, no I/O. The product's brain. |
| `server/` | Node/Express backend; **only** place that talks to DATEV. |
| `app/` | React/Vite SPA. Renders nodes, dispatches answers to the engine. No business logic. |

## Develop

```bash
npm install
npm run test          # run the engine unit tests (shared)
npm run dev:server    # backend on http://localhost:5179
npm run dev:app       # UI on http://localhost:5178 (proxies /api → 5179)
```

## Data model

See [docs/data-model.html](docs/data-model.html) — regenerate it whenever the model changes.

## License

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)

This project is licensed under the **GNU Affero General Public License v3.0** (AGPLv3).
You are free to use, modify, and distribute this software under the terms of the AGPLv3.
If you use this software to provide a network service, you must make the full source code
of your modifications available to users of that service.

**Commercial License:** If you wish to use this software in a closed-source or proprietary
product, a commercial license is available. Contact: tobias.a.w.heinrich@gmail.com

See [LICENSE](LICENSE) for the full AGPLv3 text.
See [LICENSE_COMMERCIAL.md](LICENSE_COMMERCIAL.md) for commercial licensing terms.
