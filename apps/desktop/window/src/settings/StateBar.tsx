import { useTranslation } from 'react-i18next';
import type { AppView } from '@desktop/app/runner-app.interface';
import { cn } from '@tillerly/ui/lib/utils';
import { Button } from '@tillerly/ui/atoms/button';
import { ACTION_VARIANT, DOT } from './state';

// Where the Runner is, the sessions it runs, and its actions: Stop or Start, Restart,
// Restart to update — each asked first, by the app, while sessions run —, and the line of
// Tillerly Desktop's update. On a machine that failed (D205), why, Try again and the logs.
export const StateBar = ({ view }: { view: AppView }) => {
  const { t } = useTranslation();
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
      <div role="status" className="flex min-w-0 items-center gap-3">
        <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', DOT[view.icon])} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{view.lines.phase}</span>
          <WhyLine why={view.lines.why} />
          <StateLine line={view.lines.sessions} />
          <StateLine line={view.lines.update} />
        </div>
      </div>
      <div className="flex gap-2">
        {view.offered.map((action) => (
          <Button
            key={action}
            size="sm"
            variant={ACTION_VARIANT[action]}
            onClick={() => void window.runnerApp.act(action)}
          >
            {t(`actions.${action}`)}
          </Button>
        ))}
      </div>
    </section>
  );
};

// A sentence, read whole: never cut as a line of figures is.
const WhyLine = ({ why }: { why: string | null }) => {
  if (why === null) {
    return null;
  }
  return <span className="text-sm text-text-2">{why}</span>;
};

const StateLine = ({ line }: { line: string | null }) => {
  if (line === null) {
    return null;
  }
  return <span className="truncate font-mono text-xs text-text-3">{line}</span>;
};
