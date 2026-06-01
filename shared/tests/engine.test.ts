import { describe, it, expect } from 'vitest';
import {
  answerNode,
  createRun,
  evaluateCondition,
  getProgress,
  isComplete,
  resolveNext,
} from '../src/engine';
import type { ChecklistTemplate } from '../src/model';

// A small template exercising linear tasks, a yes/no branch, conditional skip,
// and two distinct end outcomes.
const template: ChecklistTemplate = {
  id: 'tpl-1',
  name: 'Mandantenannahme',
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
        { value: 'no', label: 'Nein', next: 'review' },
      ],
    },
    { id: 'kyc', type: 'task', title: 'KYC durchführen', required: true, next: 'review' },
    {
      id: 'review',
      type: 'task',
      title: 'Risikobewertung',
      required: false,
      next: 'highRiskNote',
    },
    {
      id: 'highRiskNote',
      type: 'task',
      title: 'Hochrisiko dokumentieren',
      required: true,
      // Only shown if the mandant is new.
      showIf: { nodeId: 'isNew', op: 'eq', value: 'yes' },
      next: 'done',
    },
    { id: 'done', type: 'end', title: 'Fertig', outcome: 'Approved' },
  ],
};

describe('evaluateCondition', () => {
  it('handles eq / neq / truthy / falsy', () => {
    const a = { isNew: 'yes' as const };
    expect(evaluateCondition({ nodeId: 'isNew', op: 'eq', value: 'yes' }, a)).toBe(true);
    expect(evaluateCondition({ nodeId: 'isNew', op: 'neq', value: 'no' }, a)).toBe(true);
    expect(evaluateCondition({ nodeId: 'isNew', op: 'truthy' }, a)).toBe(true);
    expect(evaluateCondition({ nodeId: 'missing', op: 'falsy' }, a)).toBe(true);
  });
});

describe('engine flow', () => {
  it('walks the "new mandant" branch through the conditional node to the end', () => {
    let run = createRun(template, 'run-1');
    expect(run.currentNodeId).toBe('start');

    run = answerNode(template, run, 'start', true);
    expect(run.currentNodeId).toBe('isNew');

    run = answerNode(template, run, 'isNew', 'yes');
    expect(run.currentNodeId).toBe('kyc'); // branch taken

    run = answerNode(template, run, 'kyc', true);
    expect(run.currentNodeId).toBe('review');

    run = answerNode(template, run, 'review', true);
    expect(run.currentNodeId).toBe('highRiskNote'); // visible because isNew === yes

    run = answerNode(template, run, 'highRiskNote', true);
    expect(isComplete(run)).toBe(true);
    expect(run.currentNodeId).toBe('done'); // points at the end node, outcome reachable
  });

  it('skips the conditional node for an existing mandant', () => {
    let run = createRun(template, 'run-2');
    run = answerNode(template, run, 'start', true);
    run = answerNode(template, run, 'isNew', 'no');
    expect(run.currentNodeId).toBe('review'); // skipped kyc via branch

    run = answerNode(template, run, 'review', false);
    // highRiskNote is hidden (isNew !== yes) → falls through to end
    expect(isComplete(run)).toBe(true);
  });

  it('rejects skipping a required task', () => {
    let run = createRun(template, 'run-3');
    expect(() => answerNode(template, run, 'start', false)).toThrow(/Required task/);
  });

  it('rejects an invalid decision option', () => {
    let run = createRun(template, 'run-4');
    run = answerNode(template, run, 'start', true);
    expect(() => answerNode(template, run, 'isNew', 'maybe')).toThrow(/Invalid option/);
  });

  it('rejects answering a node the run is not on', () => {
    const run = createRun(template, 'run-5');
    expect(() => answerNode(template, run, 'kyc', true)).toThrow(/run is at/);
  });

  it('reports progress against visible nodes', () => {
    let run = createRun(template, 'run-6');
    run = answerNode(template, run, 'start', true);
    const p = getProgress(template, run);
    expect(p.answered).toBe(1);
    expect(p.total).toBeGreaterThan(0);
  });

  it('resolveNext detects a cycle of skipped nodes', () => {
    // b and c are both hidden and point at each other → an infinite skip loop.
    const looped: ChecklistTemplate = {
      id: 'loop',
      name: 'loop',
      version: '1.0.0',
      startNodeId: 'a',
      nodes: [
        { id: 'a', type: 'task', title: 'a', required: false, next: 'b' },
        { id: 'b', type: 'task', title: 'b', required: false, showIf: { nodeId: 'x', op: 'eq', value: '1' }, next: 'c' },
        { id: 'c', type: 'task', title: 'c', required: false, showIf: { nodeId: 'x', op: 'eq', value: '1' }, next: 'b' },
      ],
    };
    const run = createRun(looped, 'r');
    expect(() => resolveNext(looped, run, 'a', true)).toThrow(/Cycle detected/);
  });
});
