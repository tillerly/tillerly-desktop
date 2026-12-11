import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { Button } from '@tillerly/ui/atoms/button';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Async } from '@tillerly/ui/organisms/Async';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { Page } from '@tillerly/ui/templates/Page';
import { TriageDetail } from './components/TriageDetail';
import { TriageProjects } from './components/TriageProjects';
import { selectedTriageOf } from './past-triages';
import { useTriages } from './queries';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';

// The sizes the member gave Triage's panes, kept in the browser (D143).
const PANES_ID = 'triage';

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('triage');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('detail.open')}
    </Button>
  );
};

// The detail pane: the triage chosen, else the newest; what an empty list says.
const Detail = ({ triage }: { triage: TriageRunView | null }) => {
  const { t } = useTranslation('triage');
  if (triage === null) {
    return <EmptyState>{t('detail.empty')}</EmptyState>;
  }
  return <TriageDetail triage={triage} />;
};

// Triage (/triage, /triage/:id): the triages run in the sidebar; the enabled projects with the
// member's schedule of each and their triage now in the main pane; the triage chosen — else the
// newest — in the detail pane beside it, a sheet on a narrow window.
export const TriagePage = ({ id }: { id: string | null }) => {
  const { t } = useTranslation('triage');
  const wide = useMediaQuery(WIDE_PANES);
  // A triage chosen in the URL opens the sheet on a window already narrow — the page is drawn again
  // for each —; one made narrow later opens it from Details.
  const [detailsOpen, setDetailsOpen] = useState(() => id !== null && !wide);
  const triages = useTriages();
  const selected = selectedTriageOf(id, triages.data);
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
            <Async query={triages}>{() => <Detail triage={selected} />}</Async>
          </div>
        }
        main={
          <div className="h-full overflow-y-auto">
            <Page
              title={t('title')}
              description={t('description')}
              actions={!wide && <DetailsButton onOpen={() => setDetailsOpen(true)} />}
            >
              <TriageProjects />
            </Page>
          </div>
        }
      />
    </div>
  );
};
