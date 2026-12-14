import { ArrowRightIcon } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useHarnesses } from '@/features/harness';
import { useMyRunner } from '@/features/my-runner';
import { useProjects, useSettings } from '@/features/workspace';
import { count } from '@tillerly/ui/lib/format/format';
import { cn } from '@tillerly/ui/lib/utils';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import {
  allDone,
  checklistOf,
  doneCountOf,
  FIRST_START_STEPS,
  type FirstStartItem,
} from './first-start';
import { FIRST_START_STEP } from './labels';
import { inShownTenant } from '@/lib/pages/tenant-paths';

const ROW = 'flex items-center gap-3 px-6 py-2 text-sm';

// A step done: its check and its words, in grey. One to do: its words, and the section of Settings
// that does it on the right, as an alert's Fix it.
const ChecklistItem = ({ item }: { item: FirstStartItem }) => {
  const { t } = useTranslation('shell');
  const { done, todo, section } = FIRST_START_STEP[item.step];
  if (item.done) {
    return (
      <li className={cn(ROW, 'text-muted-foreground')}>
        <StatusGlyph state="done" />
        {t(done)}
      </li>
    );
  }
  return (
    <li className={ROW}>
      <StatusGlyph state="unset" />
      <span className="min-w-0 flex-1">{t(todo)}</span>
      <Link
        to={inShownTenant(item.to)}
        className={cn(linkClassName, 'inline-flex shrink-0 items-center gap-1')}
      >
        {t('firstStart.open', { section: t(section) })}
        <ArrowRightIcon className="size-3.5" aria-hidden="true" />
      </Link>
    </li>
  );
};

// The checklist's place while its facts load, at its height — its label's line and a row a step —, so
// the section under it does not move when they arrive; if all is done, it closes once.
const ChecklistLoading = () => (
  <div aria-hidden="true" className="flex flex-col border-b py-1">
    {/* Each skeleton one line of its row's type high (1lh): the rows' own height, whatever the font. */}
    <div className="px-6 pt-2 text-xs">
      <Skeleton className="h-[1lh] w-40" />
    </div>
    {FIRST_START_STEPS.map((step) => (
      <div key={step} className={ROW}>
        <Skeleton className="h-[1lh] w-64" />
      </div>
    ))}
  </div>
);

// What the agents still need, across the top of every section of Settings — like the alerts' rows,
// above the section's own header (D138) —: its label and how many steps are done, then a row a
// step, until all of it is done. Its place kept while the facts load; nothing when one of them cannot
// be read: each section says that itself.
export const FirstStartChecklist = () => {
  const { t } = useTranslation('shell');
  const headingId = useId();
  const runnerRead = useMyRunner();
  const harnessesRead = useHarnesses();
  const settingsRead = useSettings();
  const projectsRead = useProjects();
  if ([runnerRead, harnessesRead, settingsRead, projectsRead].some((read) => read.isPending)) {
    return <ChecklistLoading />;
  }
  const mine = runnerRead.data;
  const harnesses = harnessesRead.data;
  const settings = settingsRead.data;
  const projects = projectsRead.data;
  if (!mine || !harnesses || !settings || !projects) {
    return null;
  }
  const items = checklistOf({
    runner: mine.runner,
    harnesses,
    reposRoot: settings.reposRoot,
    projects,
  });
  if (allDone(items)) {
    return null;
  }
  return (
    <section aria-labelledby={headingId} className="flex flex-col border-b py-1">
      <div className="flex items-baseline justify-between gap-4 px-6 pt-2">
        <h2 id={headingId} className="text-xs font-medium text-text-3">
          {t('firstStart.title')}
        </h2>
        <span className="text-xs text-text-3 tabular-nums">
          {t('firstStart.progress', {
            done: count(doneCountOf(items)),
            total: count(items.length),
          })}
        </span>
      </div>
      <ul>
        {items.map((item) => (
          <ChecklistItem key={item.step} item={item} />
        ))}
      </ul>
    </section>
  );
};
