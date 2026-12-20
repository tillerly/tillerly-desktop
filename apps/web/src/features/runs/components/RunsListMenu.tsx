import { useTranslation } from 'react-i18next';
import { NavLink, useMatch } from 'react-router';
import { Async } from '@tillerly/ui/organisms/Async';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';
import {
  ListMenuContent,
  ListMenuGroup,
  ListMenuMore,
  ListMenuRow,
  ListMenuSkeleton,
} from '@tillerly/ui/organisms/ListMenu';
import { RUN_ROUTE, runPath } from '@/lib/pages/paths/runs';
import { inShownTenant, patternInShownTenant } from '@/lib/pages/tenant-paths';
import { useRun, useScopeRuns } from '../queries';
import { runScopeOf, SCOPE_HEADING, type RunScope } from '../run-scope';
import { RunLines } from './RunList';

// The sessions of a scope, under its heading, as the list groups them: each a link to its page, the
// one shown marked; Load more.
const ScopeRows = ({ scope }: { scope: RunScope }) => {
  const { t } = useTranslation('runs');
  const runs = useScopeRuns(scope);
  return (
    <>
      <ListMenuGroup title={t(SCOPE_HEADING[scope.kind], { name: scope.name })}>
        <Async query={runs} loading={<ListMenuSkeleton />}>
          {(list) =>
            list.map((run) => (
              <ListMenuRow key={run.id}>
                <NavLink to={inShownTenant(runPath(run.id))}>
                  <RunLines run={run} />
                </NavLink>
              </ListMenuRow>
            ))
          }
        </Async>
      </ListMenuGroup>
      <ListMenuMore list={runs} />
    </>
  );
};

// The scope of the session shown; none for a session of no plan, no ticket and no project's triage,
// whose page lights Work, which opens no menu (runSectionOf).
const SessionScope = ({ run }: { run: RunDetailView }) => {
  const scope = runScopeOf(run);
  if (scope === null) {
    return null;
  }
  return <ScopeRows scope={scope} />;
};

// The sessions beside the one shown, under the list's name, once the session is read: its list's
// place meanwhile, and why it could not be read.
const SessionMenu = ({ id }: { id: string }) => {
  const { t } = useTranslation('runs');
  const run = useRun(id);
  return (
    <ListMenuContent title={t('detail.sessions')}>
      <Async query={run} loading={<ListMenuSkeleton />}>
        {(read) => <SessionScope run={read} />}
      </Async>
    </ListMenuContent>
  );
};

// The sessions beside the one shown in a menu, the sidebar collapsed to its icons (D218): on a
// session's page, the entry its work belongs to opens them — those of its plan, its ticket or its
// project's triages, newest first. The list's own queries: the same reads, at the same pace.
export const RunsListMenu = () => {
  const id = useMatch(patternInShownTenant(RUN_ROUTE))?.params.id;
  if (id === undefined) {
    return null;
  }
  return <SessionMenu id={id} />;
};
