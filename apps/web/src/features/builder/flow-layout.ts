import type { BuilderStep, BuilderStepView } from '@tillerly/contracts/builder/builder.types';
import type { Edge, Node } from '@xyflow/react';

// The flow on the canvas: its seven boxes left to right at fixed positions, sized to fit a laptop's
// page, and the arrows between them with the loop back to the resolver.
//
// The size of a box and the space between two, in the canvas's units: the seven boxes make 1040,
// so the flow fits a laptop's page with the sidebar open at about its own size.
export const STEP_NODE_WIDTH = 128;
export const STEP_NODE_HEIGHT = 96;
const STEP_GAP = 24;
const ROW_Y = 0;

export interface StepNodeData extends Record<string, unknown> {
  view: BuilderStepView;
  current: boolean;
}

export type StepNode = Node<StepNodeData, 'step'>;

// The loop of the flow: a review, an answer or a fix sends the pull request back to the resolver.
const LOOP: { from: BuilderStep; to: BuilderStep } = { from: 'pull_request', to: 'resolve' };

// The boxes, left to right in the order of the flow: the flow is fixed, so are the positions.
export const stepNodesOf = (
  steps: readonly BuilderStepView[],
  current: BuilderStep | null,
): StepNode[] =>
  steps.map((view, index) => ({
    id: view.step,
    type: 'step',
    position: { x: index * (STEP_NODE_WIDTH + STEP_GAP), y: ROW_Y },
    data: { view, current: view.step === current },
    draggable: false,
    connectable: false,
    width: STEP_NODE_WIDTH,
    height: STEP_NODE_HEIGHT,
  }));

// An arrow from each box to the next, and the loop back from the pull request to the resolver,
// drawn moving while the resolver works on it again.
export const stepEdgesOf = (steps: readonly BuilderStepView[]): Edge[] => [
  ...steps.slice(1).map((view, index) => ({
    id: `${steps[index]?.step}-${view.step}`,
    source: steps[index]?.step ?? '',
    target: view.step,
  })),
  {
    id: `${LOOP.from}-${LOOP.to}`,
    source: LOOP.from,
    target: LOOP.to,
    type: 'smoothstep',
    sourceHandle: 'loop-out',
    targetHandle: 'loop-in',
    animated: steps.some(
      (view) => view.step === LOOP.to && view.state === 'running' && view.attempt > 1,
    ),
  },
];
