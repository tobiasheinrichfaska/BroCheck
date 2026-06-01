# 02 — DATEV Dokumentenablage panel

Validates the read-only DATEV document list at the bottom of the BroCheck page. The panel
talks only to the BroCheck backend (`/api/datev`), never to DATEVconnect directly.

---

## MT-05: DATEV not configured

**Preconditions:** Backend started **without** the DATEV env vars (the default). UI open at
http://localhost:5178.

**Steps:**
1. Scroll to the "DATEV Dokumentenablage" section.

**Expected:** A grey message: "DATEV ist nicht konfiguriert. Setze `DATEV_BASE_URL`,
`DATEV_USER` und `DATEV_PASSWORD` für den Server." (Not obvious: this is the **correct** state
when no credentials are set — the backend returns HTTP 503 and the UI shows this instead of
erroring. No red error, no crash.)

---

## MT-06: DATEV configured against a live DATEVconnect

**Preconditions:** DATEVconnect DMS is installed and reachable on this machine. Start the
backend with the env vars set, e.g. (PowerShell):
```powershell
$env:DATEV_BASE_URL = "https://localhost:58452/datev/api/dms/v2"
$env:DATEV_USER = "<dms-user>"
$env:DATEV_PASSWORD = "<dms-password>"
$env:DATEV_ALLOW_SELF_SIGNED = "true"   # localhost serves a self-signed cert
npm run dev:server
```

**Steps:**
1. Reload http://localhost:5178 and scroll to the DATEV section.

**Expected:** A list of documents, each shown as `description.extension — folderName`
(e.g. "Bilanz 2025.pdf — Steuern"). Documents without a description show "(ohne Beschreibung)".
If DATEVconnect rejects the credentials, the panel shows "Fehler: HTTP 401" (not a crash).

---

## MT-08: Windows SSO (no credentials)

**Preconditions:** Running on the DATEV workstation, logged in as a DATEV user. `curl.exe`
present (Windows 10/11).

**Steps:**
1. Start the backend with SSO and no user/password:
```powershell
$env:DATEV_BASE_URL = "https://localhost:58452/datev/api/dms/v2"
$env:DATEV_AUTH = "sso"; $env:DATEV_ALLOW_SELF_SIGNED = "true"
npm run datev:check
```

**Expected:** It authenticates as the current Windows user with **no password entered**. If the
DMS license is present → "✅ DATEVconnect reachable…". If not → "⚠ … NOT licensed … product 63218"
(exit code 3). Either way, reaching this point proves passwordless SSO works.

---

## MT-09: License-missing message in the UI

**Preconditions:** DATEV configured (SSO or Basic) on an install where DATEVconnect
Dokumentenmanagement (product 63218) is **not** licensed.

**Steps:**
1. Open the BroCheck UI and scroll to the DATEV section.

**Expected:** An amber message: "DATEVconnect Dokumentenmanagement-Lizenz fehlt — Produkt **63218**
bestellen…". (Not obvious: this is distinct from the grey "nicht konfiguriert" and the red generic
error — it specifically means auth succeeded but the feature isn't licensed. The backend returns
HTTP 402 here.)

---

## MT-10: Discover DATEVconnect on the network

**Preconditions:** On a machine on the same LAN as the DATEV server.

**Steps:**
1. From source: `npm run datev:discover` (or open `http://localhost:5179/api/datev/discover`).

**Expected:** It scans the local /24 and either prints found server(s) with a ready-to-use
`DATEV_BASE_URL`, or reports none found. (Not obvious: "none found" is the **normal** result
unless DATEVconnect was explicitly enabled for network access and the firewall opened for port
58452 — by default it binds localhost only, so there is nothing on the LAN to discover. The
intended deployment is to run BroCheck *on* the DATEV server and use `localhost`.)

---

## MT-07: Backend DATEV endpoint directly

**Preconditions:** Backend configured as in MT-06.

**Steps:**
1. Open http://localhost:5179/api/datev/info in a browser.

**Expected:** JSON with `environment`, `dataPath`, `isClientInstalled`, and a `versions` array.
With no config set, this returns HTTP 503 `{ "error": "DATEV not configured" }` instead.
