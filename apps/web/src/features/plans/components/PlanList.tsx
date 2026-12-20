import { useTranslation } from 'react-i18next';
import { Link, NavLink, useMatch } from 'react-router';
import { count } from '@tillerly/ui/lib/format/format';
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
import { NEW_PLAN_PATH, PLAN_ROUTE, PLANS_PATH, planPath } from '@/lib/pages/paths/plans';
import {
  GROUP_HEADING,
  planGlyphOf,
  planGroupsOf,
  planLineOf,
  type PlanGroupView,
} from '../plan-groups';
import { usePlans } from '../queries';
import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';
import { inShownTenant, patternInShownTenant } from '@/lib/pages/tenant-paths';

// The rows shown while the list is first read.
const SKELETON_ROWS = 3;

// A plan's glyph, its title and where it is: a row of the list, and of its menu (D218).
export const PlanLines = ({ plan }: { plan: PlanSummaryView }) => (
  <GlyphLines glyph={planGlyphOf(plan)} title={plan.title} meta={planLineOf(plan)} />
);

// One plan of the list: a link to its page.
const PlanRow = ({ plan, selected }: { plan: PlanSummaryView; selected: boolean }) => (
  <SidebarMenuItem>
    <SidebarMenuButton asChild size="lg" isActive={selected} className={SELECTED_ENTRY}>
      <NavLink to={inShownTenant(planPath(plan.id))}>
        <PlanLines plan={plan} />
      </NavLink>
    </SidebarMenuButton>
  </SidebarMenuItem>
);

// A group under its heading, with how many it holds.
const PlanGroupRows = ({
  view,
  selectedId,
}: {
  view: PlanGroupView;
  selectedId: string | null;
}) => {
  const { t } = useTranslation('plans');
  return (
    <section aria-label={t(GROUP_HEADING[view.group])} className="flex flex-col gap-0.5">
      <h3 className="flex items-center gap-1.5 px-2 pt-2 text-xs font-medium text-text-3">
        {t(GROUP_HEADING[view.group])}
        <span className="font-mono">{count(view.plans.length)}</span>
      </h3>
      <SidebarMenu>
        {view.plans.map((plan) => (
          <PlanRow key={plan.id} plan={plan} selected={plan.id === selectedId} />
        ))}
      </SidebarMenu>
    </section>
  );
};

const ListSkeleton = () => (
  <>
    {Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <SidebarMenuSkeleton key={index} showIcon />
    ))}
  </>
);

const Plans = () => {
  const { t } = useTranslation('plans');
  const plans = usePlans();
  const selectedId = useMatch(patternInShownTenant(PLAN_ROUTE))?.params.id ?? null;
  return (
    <nav
      aria-label={t('list.title')}
      className="flex flex-1 flex-col group-data-[collapsible=icon]:hidden"
    >
      <SidebarGroup>
        <SidebarGroupLabel>{t('list.title')}</SidebarGroupLabel>
        <SidebarGroupContent>
          <Async
            query={plans}
            loading={<ListSkeleton />}
            isEmpty={(list) => list.length === 0}
            empty={<p className="px-2 py-1 text-xs text-text-3">{t('list.empty')}</p>}
          >
            {(list) =>
              planGroupsOf(list).map((view) => (
                <PlanGroupRows key={view.group} view={view} selectedId={selectedId} />
              ))
            }
          </Async>
          <LoadMore list={plans} />
        </SidebarGroupContent>
      </SidebarGroup>
      <div className="sticky bottom-0 mt-auto bg-sidebar p-2">
        <Button asChild variant="outline" className="w-full">
          <Link to={inShownTenant(NEW_PLAN_PATH)}>{t('list.newPlan')}</Link>
        </Button>
      </div>
    </nav>
  );
};

// The plans in the sidebar, under the navigation while a page of Plans is open (D138): in four
// groups — Needs you, Planning, Implementing, Done —, each row a link to its plan's page, and New
// plan at the foot. Hidden when the sidebar is collapsed to its icons, where Plans' icon opens it in a
// menu (PlansListMenu, D218).
export const PlanList = () => {
  const inPlans = useMatch(patternInShownTenant(`${PLANS_PATH}/*`));
  if (inPlans === null) {
    return null;
  }
  return <Plans />;
};
