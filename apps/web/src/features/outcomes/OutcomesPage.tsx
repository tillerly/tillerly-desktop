import { useTranslation } from 'react-i18next';
import { useMe, useTenantKind } from '@/features/members';
import { useTeams } from '@/features/teams';
import { Async } from '@tillerly/ui/organisms/Async';
import { Page } from '@tillerly/ui/templates/Page';
import { OutcomesControls } from './components/OutcomesControls';
import { OutcomesFigures } from './components/OutcomesFigures';
import { OutcomesSkeleton } from './components/OutcomesSkeleton';
import { QuietPeriod } from './components/QuietPeriod';
import { isQuietPeriod } from './figures';
import { dayIn, presetRange, quietPresetsOf, viewerTimeZone, type DayRange } from './periods';
import { useOutcomes } from './queries';
import { scopeOptionsOf } from './scopes';
import {
  paramsWith,
  paramsWithPeriod,
  paramsWithPrevious,
  paramsWithScope,
  queryOf,
} from './search';
import { useOutcomesSearch } from './use-outcomes-search';

// /outcomes (D149): what the agents delivered over any days, at what cost, and whether it
// is getting better — the organization's, a team's or a member's, as the viewer may read them; in a
// person's own tenant, theirs alone, its teams never asked for.
// Everything shown is in the URL; the figures of another period stay on screen until theirs arrive.
export const OutcomesPage = () => {
  const { t } = useTranslation('outcomes');
  const tz = viewerTimeZone();
  const today = dayIn(new Date(), tz);
  const { search, show } = useOutcomesSearch(today);
  const outcomes = useOutcomes(queryOf(search, tz));
  const me = useMe();
  const kind = useTenantKind();
  const teams = useTeams();
  const historyFrom = outcomes.data?.historyFrom ?? null;
  const showPeriod = (range: DayRange) => show(paramsWithPeriod(search, range));
  return (
    <Page
      title={t('title')}
      description={t('description')}
      actions={
        <OutcomesControls
          search={search}
          scopes={scopeOptionsOf({
            me: me.data,
            kind,
            teams: teams.data,
            search,
            subject: outcomes.data?.subject ?? null,
          })}
          today={today}
          historyFrom={historyFrom}
          onScope={(option) => show(paramsWithScope(search, option.scope, option.id))}
          onPeriod={showPeriod}
          onBucket={(bucket) => show(paramsWith(search, 'bucket', bucket))}
        />
      }
    >
      <Async
        query={outcomes}
        loading={<OutcomesSkeleton />}
        isEmpty={isQuietPeriod}
        empty={
          <QuietPeriod
            presets={quietPresetsOf(search, today, historyFrom)}
            onPreset={(preset) => showPeriod(presetRange(preset, today, historyFrom ?? today))}
          />
        }
      >
        {(view) => (
          <OutcomesFigures
            view={view}
            search={search}
            onMetric={(metric) => show(paramsWith(search, 'metric', metric))}
            onPrevious={(previous) => show(paramsWithPrevious(search, previous))}
            onView={(chartView) => show(paramsWith(search, 'view', chartView))}
          />
        )}
      </Async>
    </Page>
  );
};
