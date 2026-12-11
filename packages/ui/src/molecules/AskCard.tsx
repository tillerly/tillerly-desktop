import type { ReactNode } from 'react';

interface AskCardProps {
  // Who or what asks: the card's heading, and its name for a screen reader.
  title: string;
  // What is asked.
  children: ReactNode;
  // Why it failed, as it was said: in Geist Mono under the ask; nothing when nothing failed.
  note?: ReactNode;
  // The action first, the others beside it; none when the action is the pane's own (a form's footer).
  actions?: ReactNode;
}

// The card's actions, the first one leading; nothing when the pane has its own.
const Actions = ({ actions }: { actions: ReactNode }) => {
  if (!actions) {
    return null;
  }
  return <div className="flex flex-wrap items-start gap-2">{actions}</div>;
};

// What waits for the person, in the black card (design/dashboard/03-COMPONENTS.md, AskCard) —
// white in the dark theme, through `inverse`: a Builder ticket's Step, Work's human action.
export const AskCard = ({ title, children, note, actions }: AskCardProps) => (
  <section
    aria-label={title}
    className="inverse flex flex-col gap-3 rounded-xl bg-background p-4 text-foreground"
  >
    <p className="text-xs text-muted-foreground">{title}</p>
    <div className="text-base whitespace-pre-line empty:hidden">{children}</div>
    {note && <p className="font-mono text-xs text-muted-foreground">{note}</p>}
    <Actions actions={actions} />
  </section>
);
