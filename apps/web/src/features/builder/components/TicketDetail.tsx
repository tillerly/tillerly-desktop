import { useTranslation } from 'react-i18next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@tillerly/ui/atoms/tabs';
import { ChecksTab } from './ChecksTab';
import { RunTab } from './RunTab';
import type { BuilderStepView, BuilderTicketView } from '@tillerly/contracts/builder/builder.types';

const CHECKS = 'checks';
const RUN = 'run';

interface TicketDetailProps {
  ticket: BuilderTicketView;
  // The Step chosen on the rail, whose session the Run tab shows.
  step: BuilderStepView | null;
}

// The detail pane of a Builder ticket: its checks — the build and QA of its head commit —, and the
// session of the Step chosen. The design's Changes tab is not drawn: the API keeps no diff.
export const TicketDetail = ({ ticket, step }: TicketDetailProps) => {
  const { t } = useTranslation('builder');
  return (
    <Tabs defaultValue={CHECKS} className="flex h-full min-h-0 flex-col gap-0">
      <TabsList
        variant="line"
        className="w-full shrink-0 justify-start gap-2 rounded-none border-b px-4 group-data-horizontal/tabs:h-13"
      >
        <TabsTrigger value={CHECKS} className="flex-none">
          {t('detail.tabs.checks')}
        </TabsTrigger>
        <TabsTrigger value={RUN} className="flex-none">
          {t('detail.tabs.run')}
        </TabsTrigger>
      </TabsList>
      <TabsContent value={CHECKS} className="min-h-0 overflow-y-auto px-4 py-1">
        <ChecksTab ticket={ticket} />
      </TabsContent>
      <TabsContent value={RUN} className="min-h-0 overflow-y-auto px-4 py-3">
        <RunTab step={step} />
      </TabsContent>
    </Tabs>
  );
};
