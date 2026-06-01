# 01 — Checklist Flow

Validates the demo checklist UI end-to-end against the shared logic engine.

---

## MT-01: Complete a task step

**Preconditions:** UI open at http://localhost:5178, fresh page load.

**Steps:**
1. Read the heading — it shows the checklist name "Demo: Mandantenannahme".
2. Note the progress line (e.g. `0/…`).
3. The first step "Unterlagen vollständig?" is a task with an **Erledigt ✓** button. Click it.

**Expected:** The view advances to the next step "Neuer Mandant?" which now shows **two
buttons** (Ja / Nein) instead of a single done button. The progress counter increments.

---

## MT-02: Take the "Ja" branch (with extra step)

**Preconditions:** You are on the "Neuer Mandant?" decision.

**Steps:**
1. Click **Ja**.

**Expected:** A step "KYC durchführen" appears — this step only exists on the "new client"
branch. (Not obvious: choosing **Nein** instead would skip KYC entirely and jump straight
to completion.) After clicking **Erledigt ✓** on KYC, the screen shows
"✅ Checkliste abgeschlossen."

---

## MT-03: Take the "Nein" branch (shorter path)

**Preconditions:** Reload the page to restart the run.

**Steps:**
1. Click **Erledigt ✓** on the first task.
2. On "Neuer Mandant?" click **Nein**.

**Expected:** The run completes immediately ("✅ Checkliste abgeschlossen") — the KYC step
is **not** shown. This demonstrates branching: the same checklist takes a different path
based on the decision.

---

## MT-04: Backend health

**Preconditions:** Backend running.

**Steps:**
1. Open http://localhost:5179/api/health in a browser.

**Expected:** JSON response `{ "ok": true, "service": "brocheck-server" }`.
