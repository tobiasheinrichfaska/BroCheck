import { useEffect, useState } from 'react';
import type { DatevDocument } from '@brocheck/shared';

// Logic-free DATEV panel: fetches documents from OUR backend (/api/datev) and renders
// them. It never talks to DATEVconnect directly and holds no business logic.

type State =
  | { kind: 'loading' }
  | { kind: 'not_configured' }
  | { kind: 'license_missing'; message: string }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; documents: DatevDocument[] };

export function DatevDocuments() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/datev/documents?top=50')
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 503) return setState({ kind: 'not_configured' });
        if (res.status === 402) {
          const body = (await res.json().catch(() => ({}))) as { message?: string };
          return setState({ kind: 'license_missing', message: body.message ?? '' });
        }
        if (!res.ok) return setState({ kind: 'error', message: `HTTP ${res.status}` });
        setState({ kind: 'ready', documents: (await res.json()) as DatevDocument[] });
      })
      .catch((e) => !cancelled && setState({ kind: 'error', message: String(e) }));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section style={{ marginTop: 32, borderTop: '1px solid #ddd', paddingTop: 16 }}>
      <h2>DATEV Dokumentenablage</h2>
      {state.kind === 'loading' && <p style={{ color: '#666' }}>Lädt…</p>}
      {state.kind === 'not_configured' && (
        <p style={{ color: '#666' }}>
          DATEV ist nicht konfiguriert. Setze <code>DATEV_BASE_URL</code>, <code>DATEV_USER</code> und{' '}
          <code>DATEV_PASSWORD</code> für den Server.
        </p>
      )}
      {state.kind === 'license_missing' && (
        <p style={{ color: '#b7791f' }}>
          DATEVconnect Dokumentenmanagement-Lizenz fehlt — Produkt <strong>63218</strong> bestellen,
          um die Dokumentenablage freizuschalten.
          {state.message ? <><br /><small style={{ color: '#666' }}>{state.message}</small></> : null}
        </p>
      )}
      {state.kind === 'error' && <p style={{ color: '#9b2c2c' }}>Fehler: {state.message}</p>}
      {state.kind === 'ready' && (
        <ul>
          {state.documents.length === 0 && <li style={{ color: '#666' }}>Keine Dokumente.</li>}
          {state.documents.map((d) => (
            <li key={d.id}>
              {d.description ?? '(ohne Beschreibung)'}
              {d.extension ? `.${d.extension}` : ''}
              {d.folderName ? ` — ${d.folderName}` : ''}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
