# BroCheck — Manual Tests

Step-by-step checks a non-developer can run to validate BroCheck by hand. These
complement the automated `shared` unit tests; they cover what only a person at the
screen can confirm (rendering, button behaviour, branch outcomes).

## Setup

1. Install Node.js 22+.
2. In a terminal at the project root: `npm install`.
3. Start the backend: `npm run dev:server` (runs on http://localhost:5179).
4. In a second terminal, start the UI: `npm run dev:app`.
5. Open **http://localhost:5178** in a browser.

## Test files

| File | Area |
|---|---|
| [01_checklist_flow.md](01_checklist_flow.md) | Running a checklist: tasks, decisions, branching, completion |
| [02_datev_documents.md](02_datev_documents.md) | DATEV document panel: unconfigured state + live listing |
