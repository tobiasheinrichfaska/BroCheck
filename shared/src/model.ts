// BroCheck data model — UI-free, framework-agnostic.
// A checklist template is a directed graph of nodes (a decision tree / flow),
// not a flat list. Branching is data: a node declares where to go next.

export type NodeId = string;

/** Answer values a run can hold, keyed by the node that produced them. */
export type AnswerValue = string | number | boolean | null;

/** A single branch a decision can take. */
export interface DecisionOption {
  /** Stable machine value stored as the answer. */
  value: string;
  /** Human label shown in the UI. */
  label: string;
  /** Node to jump to when this option is chosen. Omit to fall through to the node's `next`. */
  next?: NodeId;
}

/**
 * A condition gates whether a node is reachable/visible. It is evaluated against
 * the answers collected so far. Kept deliberately small and data-driven; extend
 * with new operators rather than embedding logic in the UI.
 */
export interface Condition {
  /** The node whose answer is inspected. */
  nodeId: NodeId;
  op: 'eq' | 'neq' | 'truthy' | 'falsy';
  /** Compared against for eq/neq. Ignored for truthy/falsy. */
  value?: AnswerValue;
}

interface BaseNode {
  id: NodeId;
  title: string;
  description?: string;
  /** When present and false-evaluating, the node is skipped entirely. */
  showIf?: Condition;
}

/** A task to tick off. Linear: proceeds to `next` (or ends the flow). */
export interface TaskNode extends BaseNode {
  type: 'task';
  required: boolean;
  next?: NodeId;
}

/** A yes/no or multiple-choice branch point. The chosen option decides the next node. */
export interface DecisionNode extends BaseNode {
  type: 'decision';
  options: DecisionOption[];
  /** Taken when the chosen option has no explicit `next`. */
  next?: NodeId;
}

/** Terminal node; reaching one ends that path of the run. */
export interface EndNode extends BaseNode {
  type: 'end';
  /** Free-form outcome label, e.g. "Approved", "Rejected — needs review". */
  outcome?: string;
}

export type ChecklistNode = TaskNode | DecisionNode | EndNode;

/** A reusable checklist definition. */
export interface ChecklistTemplate {
  id: string;
  name: string;
  description?: string;
  /** Semantic version of the template itself. */
  version: string;
  startNodeId: NodeId;
  nodes: ChecklistNode[];
}

export type RunStatus = 'in_progress' | 'completed';

/** A single execution of a template by a user. */
export interface ChecklistRun {
  id: string;
  templateId: string;
  /** Answers/completions keyed by node id. */
  answers: Record<NodeId, AnswerValue>;
  /**
   * The node the user is currently on. When the run completes it points at the
   * terminal end node (so its `outcome` is reachable), or null if a path simply
   * ran out of successors without an explicit end node.
   */
  currentNodeId: NodeId | null;
  status: RunStatus;
}
