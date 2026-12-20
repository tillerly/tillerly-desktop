import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useMatch } from 'react-router';
import { runGlyphOf } from '@/features/runs';
import { Button } from '@tillerly/ui/atoms/button';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from '@tillerly/ui/atoms/sidebar';
import { GlyphLines } from '@tillerly/ui/molecules/GlyphLines';
import { Async } from '@tillerly/ui/organisms/Async';
import { LoadMore } from '@tillerly/ui/organisms/LoadMore';
import { SELECTED_ENTRY } from '@tillerly/ui/molecules/selection';
import { selectedTriageOf, triageLineOf } from '../past-triages';
import { TRIAGE_PATH, TRIAGE_RUN_ROUTE, triagePath } from '@/lib/pages/paths/triage';
import { useTriages } from '../queries';
import { NewTriageDialog } from './NewTriageDialog';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';
import { inShownTenant, patternInShownTenant } from '@/lib/pages/tenant-paths';

// The rows shown while the list is first read.
const SKELETON_ROWS = 3;

// A triage's glyph, its project, when and what it found: a row of the list, and of its menu (D218).
export const TriageLines = ({ triage }: { triage: TriageRunView }) => (
  <GlyphLines
    glyph={runGlyphOf({ status: triage.status, blocked: triage.blockedReason !== null })}
    title={triage.projectName}
    meta={triageLineOf(triage)}
  />
);

// One triage of the list: a link that shows it.
const TriageRow = ({ triage, selected }: { triage: TriageRunView; selected: boolean }) => (
  <SidebarMenuItem>
    <SidebarMenuButton asChild size="lg" isActive={selected} className={SELECTED_ENTRY}>
      <NavLink to={inShownTenant(triagePath(triage.id))}>
        <TriageLines triage={triage} />
      </NavLink>
    </SidebarMenuButton>
  </SidebarMenuItem>
);

const ListSkeleton = () => (
  <>
    {Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <SidebarMenuSkeleton key={index} showIcon />
    ))}
  </>
);

// New triage, at the foot of the list: a dialog.
const NewTriage = () => {
  const { t } = useTranslation('triage');
  const [creating, setCreating] = useState(false);
  return (
    <div className="sticky bottom-0 mt-auto bg-sidebar p-2">
      <Button variant="outline" className="w-full" onClick={() => setCreating(true)}>
        {t('new.open')}
      </Button>
      <NewTriageDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
};

const Triages = () => {
  const { t } = useTranslation('triage');
  const triages = useTriages();
  const id = useMatch(patternInShownTenant(TRIAGE_RUN_ROUTE))?.params.id ?? null;
  const selectedId = selectedTriageOf(id, triages.data)?.id ?? null;
  return (
    <nav
      aria-label={t('list.title')}
      className="flex flex-1 flex-col group-data-[collapsible=icon]:hidden"
    >
      <SidebarGroup>
        <SidebarGroupLabel>{t('list.title')}</SidebarGroupLabel>
        {/* What the list says when its read fails sits under the label, as its rows do. */}
        <SidebarGroupContent className="*:data-[slot=field-error]:px-2">
          <Async
            query={triages}
            loading={
              <SidebarMenu>
                <ListSkeleton />
              </SidebarMenu>
            }
            isEmpty={(list) => list.length === 0}
            empty={<p className="px-2 py-1 text-xs text-text-3">{t('list.empty')}</p>}
          >
            {(list) => (
              <SidebarMenu>
                {list.map((triage) => (
                  <TriageRow key={triage.id} triage={triage} selected={triage.id === selectedId} />
                ))}
              </SidebarMenu>
            )}
          </Async>
          <LoadMore list={triages} />
        </SidebarGroupContent>
      </SidebarGroup>
      <NewTriage />
    </nav>
  );
};

// The triages run, in the sidebar under the navigation while Triage is open: newest first,
// each a link that shows it beside the projects, the one shown marked; Load more; New triage at the
// foot. Hidden when the sidebar is collapsed to its icons, where Triage's icon opens it in a menu
// (TriageListMenu, D218).
export const TriageList = () => {
  const inTriage = useMatch(patternInShownTenant(`${TRIAGE_PATH}/*`));
  if (inTriage === null) {
    return null;
  }
  return <Triages />;
};
