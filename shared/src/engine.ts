// BroCheck logic engine — pure functions over the data model.
// No UI, no I/O. Every rule here must be exercisable in a plain unit test.

import type {
  AnswerValue,
  ChecklistNode,
  ChecklistRun,
  ChecklistTemplate,
  Condition,
  NodeId,
} from './model';

function indexNodes(template: ChecklistTemplate): Map<NodeId, ChecklistNode> {
  const map = new Map<NodeId, ChecklistNode>();
  for (const node of template.nodes) map.set(node.id, node);
  return map;
}

export function getNode(template: ChecklistTemplate, id: NodeId): ChecklistNode {
  const node = indexNodes(template).get(id);
  if (!node) throw new Error(`Unknown node id: ${id}`);
  return node;
}

/** Evaluate a visibility/skip condition against the answers gathered so far. */
export function evaluateCondition(
  condition: Condition,
  answers: Record<NodeId, AnswerValue>,
): boolean {
  const actual = answers[condition.nodeId] ?? null;
  switch (condition.op) {
    case 'eq':
      return actual === (condition.value ?? null);
    case 'neq':
      return actual !== (condition.value ?? null);
    case 'truthy':
      return Boolean(actual);
    case 'falsy':
      return !actual;
  }
}

/** Whether a node should be presented given the current answers. */
export function isNodeVisible(node: ChecklistNode, run: ChecklistRun): boolean {
  if (!node.showIf) return true;
  return evaluateCondition(node.showIf, run.answers);
}

/** Begin a fresh run positioned at the template's entry node. */
export function createRun(template: ChecklistTemplate, id: string): ChecklistRun {
  return {
    id,
    templateId: template.id,
    answers: {},
    currentNodeId: template.startNodeId,
    status: 'in_progress',
  };
}

/**
 * Resolve the raw "next" target a node points at, given an answer.
 * Decision nodes branch on the chosen option; tasks fall through to `next`.
 * Returns null when the node has no successor.
 */
function rawNext(node: ChecklistNode, answer: AnswerValue): NodeId | null {
  switch (node.type) {
    case 'decision': {
      const chosen = node.options.find((o) => o.value === answer);
      return chosen?.next ?? node.next ?? null;
    }
    case 'task':
      return node.next ?? null;
    case 'end':
      return null;
  }
}

/**
 * Follow links from `fromId` (after applying `answer` at that node) and skip
 * over any nodes whose `showIf` excludes them, returning the first reachable
 * visible node — or null if the path runs out.
 */
export function resolveNext(
  template: ChecklistTemplate,
  run: ChecklistRun,
  fromId: NodeId,
  answer: AnswerValue,
): NodeId | null {
  let targetId = rawNext(getNode(template, fromId), answer);
  const guard = new Set<NodeId>();
  while (targetId !== null) {
    if (guard.has(targetId)) throw new Error(`Cycle detected reaching node: ${targetId}`);
    guard.add(targetId);
    const target = getNode(template, targetId);
    if (isNodeVisible(target, run)) return targetId;
    // Skipped node: continue along its own default link with no answer.
    targetId = rawNext(target, null);
  }
  return null;
}

/**
 * Record an answer/completion for the current node and advance the run.
 * - Decision nodes: `value` must match one of the options.
 * - Task nodes: `value` is typically `true` (done); required tasks reject falsy.
 * Returns a new run object (does not mutate the input).
 */
export function answerNode(
  template: ChecklistTemplate,
  run: ChecklistRun,
  nodeId: NodeId,
  value: AnswerValue,
): ChecklistRun {
  if (run.currentNodeId !== nodeId) {
    throw new Error(`Cannot answer ${nodeId}: run is at ${run.currentNodeId ?? 'end'}`);
  }
  const node = getNode(template, nodeId);

  if (node.type === 'decision' && !node.options.some((o) => o.value === value)) {
    throw new Error(`Invalid option "${String(value)}" for decision ${nodeId}`);
  }
  if (node.type === 'task' && node.required && !value) {
    throw new Error(`Required task ${nodeId} cannot be skipped`);
  }
  if (node.type === 'end') {
    throw new Error(`Node ${nodeId} is terminal and takes no answer`);
  }

  const answers = { ...run.answers, [nodeId]: value };
  const nextId = resolveNext(template, { ...run, answers }, nodeId, value);
  const atEnd = nextId === null || getNode(template, nextId).type === 'end';

  return {
    ...run,
    answers,
    currentNodeId: nextId,
    status: atEnd ? 'completed' : 'in_progress',
  };
}

export function isComplete(run: ChecklistRun): boolean {
  return run.status === 'completed';
}

/** Count of answered nodes vs. total visible nodes — a coarse progress signal. */
export function getProgress(
  template: ChecklistTemplate,
  run: ChecklistRun,
): { answered: number; total: number } {
  const total = template.nodes.filter(
    (n) => n.type !== 'end' && isNodeVisible(n, run),
  ).length;
  const answered = Object.keys(run.answers).length;
  return { answered, total };
}
