import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useTranslation } from 'react-i18next';
import { Card } from '@tillerly/ui/atoms/card';
import { cn } from '@tillerly/ui/lib/utils';
import type { StepNode } from '../flow-layout';
import { STEP_LABEL } from '../labels';
import { StepStateBadge } from './StepStateBadge';

// One box of the flow: the Step, then its state and its attempt under it. The current Step is outlined; a click
// opens its details (BuilderCanvas). The handles are fixed: nothing is connected by hand.
export const StepNodeView = ({ data }: NodeProps<StepNode>) => {
  const { t } = useTranslation('builder');
  const { view, current } = data;
  return (
    <Card
      className={cn(
        'h-full w-full cursor-pointer justify-between gap-1 px-3 py-2',
        current && 'ring-2 ring-primary',
      )}
    >
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <Handle type="target" id="loop-in" position={Position.Bottom} isConnectable={false} />
      <span className="text-sm leading-tight font-medium">{t(STEP_LABEL[view.step])}</span>
      <div className="flex flex-col items-start gap-1">
        <StepStateBadge state={view.state} />
        <span className="text-xs text-muted-foreground tabular-nums">
          {t('facts.attemptOf', { count: view.attempt })}
        </span>
      </div>
      <Handle type="source" position={Position.Right} isConnectable={false} />
      <Handle type="source" id="loop-out" position={Position.Bottom} isConnectable={false} />
    </Card>
  );
};
