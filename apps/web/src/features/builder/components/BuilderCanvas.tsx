import type { BuilderStep, BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { Background, Controls, ReactFlow, type NodeTypes } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useTheme } from 'next-themes';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { stepEdgesOf, stepNodesOf } from '../flow-layout';
import { StepNodeView } from './StepNodeView';

const NODE_TYPES: NodeTypes = { step: StepNodeView };

// The canvas follows the theme the member chose: light, dark, or the system's.
const COLOR_MODE = { light: 'light', dark: 'dark' } as const;

// On a wide page the flow is shown at its own size, never enlarged past it.
const FIT_VIEW = { maxZoom: 1 };

interface BuilderCanvasProps {
  ticket: BuilderTicketView;
  onSelectStep: (step: BuilderStep) => void;
}

// The flow of one Builder ticket: its seven boxes in a row and the loop back to the resolver, panned
// and zoomed, never edited (the flow is fixed).
export const BuilderCanvas = ({ ticket, onSelectStep }: BuilderCanvasProps) => {
  const { t } = useTranslation('builder');
  const { resolvedTheme } = useTheme();
  const nodes = useMemo(() => stepNodesOf(ticket.steps, ticket.currentStep), [ticket]);
  const edges = useMemo(() => stepEdgesOf(ticket.steps), [ticket]);
  return (
    <ReactFlow
      aria-label={t('canvas.label', { key: ticket.key })}
      nodes={nodes}
      edges={edges}
      nodeTypes={NODE_TYPES}
      colorMode={COLOR_MODE[resolvedTheme === 'dark' ? 'dark' : 'light']}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      onNodeClick={(_event, node) => onSelectStep(node.data.view.step)}
      fitView
      fitViewOptions={FIT_VIEW}
      proOptions={{ hideAttribution: true }}
    >
      <Background />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
};
