import { useMemo, useState } from 'react';
import {
  answerNode,
  createRun,
  getNode,
  getProgress,
  isComplete,
  type ChecklistRun,
  type ChecklistTemplate,
} from '@brocheck/shared';
import { DatevDocuments } from './DatevDocuments';

// Demo template lives here only as a placeholder; real templates will load from
// the backend. The UI layer holds NO checklist logic — it renders the current
// node and dispatches answers back into the @brocheck/shared engine.
const demo: ChecklistTemplate = {
  id: 'demo',
  name: 'Demo: Mandantenannahme',
  version: '1.0.0',
  startNodeId: 'start',
  nodes: [
    { id: 'start', type: 'task', title: 'Unterlagen vollständig?', required: true, next: 'isNew' },
    {
      id: 'isNew',
      type: 'decision',
      title: 'Neuer Mandant?',
      options: [
        { value: 'yes', label: 'Ja', next: 'kyc' },
        { value: 'no', label: 'Nein', next: 'done' },
      ],
    },
    { id: 'kyc', type: 'task', title: 'KYC durchführen', required: true, next: 'done' },
    { id: 'done', type: 'end', title: 'Fertig', outcome: 'Abgeschlossen' },
  ],
};

export function App() {
  const [run, setRun] = useState<ChecklistRun>(() => createRun(demo, 'demo-run'));
  const node = useMemo(
    () => (run.currentNodeId ? getNode(demo, run.currentNodeId) : null),
    [run.currentNodeId],
  );
  const progress = getProgress(demo, run);

  if (isComplete(run) || !node) {
    return (
      <main style={{ fontFamily: 'system-ui', padding: 24 }}>
        <h1>BroCheck</h1>
        <p>✅ Checkliste abgeschlossen.</p>
        <DatevDocuments />
      </main>
    );
  }

  return (
    <main style={{ fontFamily: 'system-ui', padding: 24, maxWidth: 560 }}>
      <h1>BroCheck</h1>
      <p style={{ color: '#666' }}>
        {demo.name} · {progress.answered}/{progress.total}
      </p>
      <h2>{node.title}</h2>
      {node.type === 'task' && (
        <button onClick={() => setRun(answerNode(demo, run, node.id, true))}>Erledigt ✓</button>
      )}
      {node.type === 'decision' &&
        node.options.map((o) => (
          <button
            key={o.value}
            style={{ marginRight: 8 }}
            onClick={() => setRun(answerNode(demo, run, node.id, o.value))}
          >
            {o.label}
          </button>
        ))}
      <DatevDocuments />
    </main>
  );
}
