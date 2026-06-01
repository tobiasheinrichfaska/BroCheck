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

## MT-07: Backend DATEV endpoint directly

**Preconditions:** Backend configured as in MT-06.

**Steps:**
1. Open http://localhost:5179/api/datev/info in a browser.

**Expected:** JSON with `environment`, `dataPath`, `isClientInstalled`, and a `versions` array.
With no config set, this returns HTTP 503 `{ "error": "DATEV not configured" }` instead.
