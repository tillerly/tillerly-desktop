import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { DropdownMenuItem, DropdownMenuSeparator } from '@tillerly/ui/atoms/dropdown-menu';
import { Async } from '@tillerly/ui/organisms/Async';
import {
  ListMenuContent,
  ListMenuMore,
  ListMenuNote,
  ListMenuRow,
  ListMenuSkeleton,
} from '@tillerly/ui/organisms/ListMenu';
import { triagePath } from '@/lib/pages/paths/triage';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { useTriages } from '../queries';
import { NewTriageDialog } from './NewTriageDialog';
import { TriageLines } from './TriageList';

// Triage's list in a menu, the sidebar collapsed to its icons (D218): the triages run, newest first,
// each a link that shows it; Load more; New triage, whose dialog stays outside the menu, which closes
// as it opens. The list's own query: the same reads, at the same pace.
export const TriageListMenu = () => {
  const { t } = useTranslation('triage');
  const triages = useTriages();
  const [creating, setCreating] = useState(false);
  return (
    <>
      <ListMenuContent title={t('list.title')}>
        <Async
          query={triages}
          loading={<ListMenuSkeleton />}
          isEmpty={(list) => list.length === 0}
          empty={<ListMenuNote>{t('list.empty')}</ListMenuNote>}
        >
          {(list) =>
            list.map((triage) => (
              <ListMenuRow key={triage.id}>
                <NavLink to={inShownTenant(triagePath(triage.id))}>
                  <TriageLines triage={triage} />
                </NavLink>
              </ListMenuRow>
            ))
          }
        </Async>
        <ListMenuMore list={triages} />
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setCreating(true)}>{t('new.open')}</DropdownMenuItem>
      </ListMenuContent>
      <NewTriageDialog open={creating} onOpenChange={setCreating} />
    </>
  );
};
