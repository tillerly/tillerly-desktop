import type { ReactNode } from 'react';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@tillerly/ui/atoms/alert';
import { NOTICE_ICON, NOTICE_VARIANT, type NoticeLevel } from './notice-levels';

interface NoticeProps {
  level?: NoticeLevel;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

// With an action, the notice is three columns — its icon, its words, its action — instead of the
// atom's action laid over a fixed right padding, which a long action covered the words with.
const WITH_ACTION = 'grid-cols-[auto_minmax(0,1fr)_auto]! gap-x-3! pr-2.5!';

const Description = ({ children }: { children?: ReactNode }) => {
  if (!children) {
    return null;
  }
  // min-w-0: the atom's 1fr column would otherwise grow to a long line it holds — a command in a
  // scrolling <pre> — and push it past the notice's edge.
  return <AlertDescription className="col-start-2 min-w-0">{children}</AlertDescription>;
};

// Its action, in its own column, beside the words and never over them.
const Action = ({ action }: { action?: ReactNode }) => {
  if (!action) {
    return null;
  }
  return (
    <AlertAction className="static col-start-3 row-span-2 row-start-1 self-start">
      {action}
    </AlertAction>
  );
};

// A message about the page or a session: waiting, failed, denied tools...
export const Notice = ({ level = 'warning', title, children, action }: NoticeProps) => {
  const Icon = NOTICE_ICON[level];
  return (
    <Alert variant={NOTICE_VARIANT[level]} className={action ? WITH_ACTION : undefined}>
      <Icon />
      <AlertTitle className="col-start-2">{title}</AlertTitle>
      <Description>{children}</Description>
      <Action action={action} />
    </Alert>
  );
};
