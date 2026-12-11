import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { ChevronRightIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@tillerly/ui/atoms/collapsible';
import { serverSummaryOf, type ServerLine, type ToolLine } from '../servers';
import { PolicyLineRow } from './PolicyLineRow';

// One tool of a server: the code's, locked, or the member's, a line of their Policy.
const ToolRow = ({ tool, agent }: { tool: ToolLine; agent: ActorType }) => {
  const { t } = useTranslation('policies');
  if (tool.mine) {
    return <PolicyLineRow line={tool.mine} agent={agent} />;
  }
  return (
    <li className="flex items-center gap-3 px-3 py-1.5 text-sm text-muted-foreground">
      <span className="min-w-0 flex-1 font-mono break-all">{tool.name}</span>
      <span className="text-xs">{t('servers.code')}</span>
    </li>
  );
};

// A server the agent has tools on: its name and its first tools, its tools on demand (D155).
export const ServerRow = ({ server, agent }: { server: ServerLine; agent: ActorType }) => {
  const { t } = useTranslation('policies');
  return (
    <li>
      <Collapsible className="group/server">
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className="h-auto w-full justify-start gap-3 rounded-none px-3 py-2 font-normal"
            aria-label={t('servers.show', { server: server.name })}
          >
            <ChevronRightIcon className="transition-transform group-data-[state=open]/server:rotate-90" />
            <span className="w-40 shrink-0 truncate text-left font-medium">{server.name}</span>
            <span className="min-w-0 flex-1 truncate text-left font-mono text-xs text-muted-foreground">
              {serverSummaryOf(server)}
            </span>
            <span className="text-xs text-muted-foreground">
              {t(server.code ? 'servers.code' : 'servers.yours')}
            </span>
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="flex flex-col divide-y border-t bg-muted/30 pl-6">
            {server.tools.map((tool) => (
              <ToolRow key={`${tool.name}-${tool.mine?.id ?? 'code'}`} tool={tool} agent={agent} />
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
};
