import type { RunLogView } from '@tillerly/contracts/runs/views/views.types';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@tillerly/ui/atoms/collapsible';
import { cn } from '@tillerly/ui/lib/utils';
import { LOG_KIND_CLASS } from '../log-kinds';
import { logTime } from '../run-log';

// A line: its number in a fixed column — its time when pointed at —, its message beside it.
const LINE = 'flex gap-x-4 break-words whitespace-pre-wrap';
const ROW = 'rounded-md px-3 py-1 hover:bg-muted';

const LineText = ({ line }: { line: RunLogView }) => (
  <>
    <span
      className="w-8 shrink-0 text-right font-mono text-xs text-text-3 tabular-nums"
      title={logTime(line.at)}
    >
      {line.seq}
    </span>
    <span
      className={cn('min-w-0 flex-1 text-sm', LOG_KIND_CLASS[line.kind], line.nested && 'pl-4')}
    >
      {line.message}
    </span>
  </>
);

// One line of the log (06-run). A line with a detail (the full input of a tool call, the full text
// of a tool error) opens and closes it on click; a subagent's lines are indented.
export const LogLine = ({ line }: { line: RunLogView }) => {
  if (!line.detail) {
    return (
      <div className={cn(ROW, LINE)}>
        <LineText line={line} />
      </div>
    );
  }
  return (
    <Collapsible className={ROW}>
      <CollapsibleTrigger asChild>
        <button type="button" className={cn(LINE, 'w-full cursor-pointer text-left')}>
          <LineText line={line} />
        </button>
      </CollapsibleTrigger>
      {/* Under the message: the width of the number's column and its gap. */}
      <CollapsibleContent asChild>
        <pre className="my-1 ml-12 rounded-md bg-muted px-3 py-2 font-mono text-xs break-words whitespace-pre-wrap">
          {line.detail}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
};
