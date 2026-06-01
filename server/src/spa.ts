// Locate the built single-file SPA (app/dist/index.html), regardless of how the
// server runs:
//   1. Packaged SEA executable   → read the embedded asset "index.html".
//   2. `node dist/server.cjs`     → read from disk (dist/ or app/dist/ under cwd).
//   3. dev (tsx, no build)        → null; the Vite dev server serves the UI.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as sea from 'node:sea';

export function loadSpaHtml(): string | null {
  // 1. SEA embedded asset (only meaningful inside a packaged executable).
  try {
    if (typeof sea.isSea === 'function' && sea.isSea()) {
      return sea.getAsset('index.html', 'utf8');
    }
  } catch {
    // fall through to disk
  }

  // 2/3. Disk lookup relative to the working directory.
  const candidates = [
    path.resolve(process.cwd(), 'index.html'),
    path.resolve(process.cwd(), 'dist/index.html'),
    path.resolve(process.cwd(), 'app/dist/index.html'),
    path.resolve(process.cwd(), '../app/dist/index.html'),
  ];
  for (const file of candidates) {
    if (existsSync(file)) return readFileSync(file, 'utf8');
  }
  return null;
}
