import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { Button } from '@tillerly/ui/atoms/button';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { SwitchField } from '@tillerly/ui/molecules/SwitchField';
import { Async } from '@tillerly/ui/organisms/Async';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { LoadMore } from '@tillerly/ui/organisms/LoadMore';
import { Page } from '@tillerly/ui/templates/Page';
import { HumanActionDetail } from './components/HumanActionDetail';
import { HumanActionRow } from './components/HumanActionRow';
import { YourTickets } from './components/YourTickets';
import { useDoneHumanActions, useOpenHumanActions } from './queries';
import { selectedActionOf } from './work-selection';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// The sizes the member gave Work's panes, kept in the browser (D143).
const PANES_ID = 'work';

interface ActionListProps {
  actions: HumanActionView[];
  selectedId: string | null;
  onChoose: () => void;
}

const ActionList = ({ actions, selectedId, onChoose }: ActionListProps) => (
  <ul className="flex flex-col">
    {actions.map((action) => (
      <HumanActionRow
        key={action.id}
        action={action}
        selected={action.id === selectedId}
        onChoose={onChoose}
      />
    ))}
  </ul>
);

// The done items, the most recently done first, by pages: read only while they are shown.
const DoneActions = ({
  shown,
  done,
  selectedId,
  onChoose,
}: {
  shown: boolean;
  done: ReturnType<typeof useDoneHumanActions>;
  selectedId: string | null;
  onChoose: () => void;
}) => {
  const { t } = useTranslation('delivery');
  if (!shown) {
    return null;
  }
  return (
    <section aria-labelledby="done-actions" className="flex flex-col gap-2">
      <h2 id="done-actions" className="px-3 text-xs font-medium text-text-3">
        {t('done.title')}
      </h2>
      <Async
        query={done}
        isEmpty={(actions) => actions.length === 0}
        empty={<EmptyState>{t('done.empty')}</EmptyState>}
      >
        {(actions) => <ActionList actions={actions} selectedId={selectedId} onChoose={onChoose} />}
      </Async>
      <LoadMore list={done} />
    </section>
  );
};

interface NeedsYouProps {
  open: ReturnType<typeof useOpenHumanActions>;
  selectedId: string | null;
  showDone: boolean;
  onShowDone: (shown: boolean) => void;
  onChoose: () => void;
}

// What waits for the member: every open human action, Show done in its heading.
const NeedsYou = ({ open, selectedId, showDone, onShowDone, onChoose }: NeedsYouProps) => {
  const { t } = useTranslation('delivery');
  return (
    <section aria-labelledby="needs-you" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4 px-3">
        <h2 id="needs-you" className="text-xs font-medium text-text-3">
          {t('needsYou.title')}
        </h2>
        <SwitchField
          label={t('needsYou.showDone')}
          checked={showDone}
          onCheckedChange={onShowDone}
        />
      </div>
      <Async
        query={open}
        isEmpty={(actions) => actions.length === 0}
        empty={<EmptyState>{t('needsYou.empty')}</EmptyState>}
      >
        {(actions) => <ActionList actions={actions} selectedId={selectedId} onChoose={onChoose} />}
      </Async>
    </section>
  );
};

// How many open human actions wait, once read.
const NeedYouCount = ({ actions }: { actions: HumanActionView[] | undefined }) => {
  const { t } = useTranslation('delivery');
  if (actions === undefined) {
    return null;
  }
  return (
    <span className="text-sm text-text-3">{t('work.needYou', { count: actions.length })}</span>
  );
};

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('delivery');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('detail.label')}
    </Button>
  );
};

// The detail pane: the human action chosen, else the first open one; what an empty list says. Drawn
// again for each: what Start asks, and a refusal said under a button, are the item's they were given
// on, never the next one's.
const Detail = ({ action }: { action: HumanActionView | null }) => {
  const { t } = useTranslation('delivery');
  if (action === null) {
    return <EmptyState>{t('needsYou.empty')}</EmptyState>;
  }
  return <HumanActionDetail key={action.id} action={action} />;
};

// Work, the home (/work, /work/:id): what waits for the member, the human action chosen in
// the detail pane beside it — a sheet on a narrow window —, and their own Builder tickets.
export const WorkPage = ({ id }: { id: string | null }) => {
  const { t } = useTranslation('delivery');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const open = useOpenHumanActions();
  const done = useDoneHumanActions(showDone);
  const selected = selectedActionOf({ id, open: open.data, done: done.data });
  const choose = () => setDetailsOpen(true);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPanes
        id={PANES_ID}
        wide={wide}
        label={t('detail.label')}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        detail={
          // Padded here, so that a failed read is too.
          <div className="h-full overflow-y-auto p-6">
            <Async query={open}>{() => <Detail action={selected} />}</Async>
          </div>
        }
        main={
          <div className="h-full overflow-y-auto">
            <Page
              title={t('work.title')}
              actions={
                <>
                  <NeedYouCount actions={open.data} />
                  {!wide && <DetailsButton onOpen={choose} />}
                </>
              }
            >
              <NeedsYou
                open={open}
                selectedId={selected?.id ?? null}
                showDone={showDone}
                onShowDone={setShowDone}
                onChoose={choose}
              />
              <DoneActions
                shown={showDone}
                done={done}
                selectedId={selected?.id ?? null}
                onChoose={choose}
              />
              <YourTickets />
            </Page>
          </div>
        }
      />
    </div>
  );
};
