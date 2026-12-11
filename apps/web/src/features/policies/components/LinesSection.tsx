import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { alsoForOf } from '../agent-tabs';
import { emptyRuleOf } from '../form';
import { FOR_EVERY_AGENT, linesFor, type LineSectionKind } from '../sections';
import { AddCommandSecretDialog } from './AddCommandSecretDialog';
import { AddRuleDialog } from './AddRuleDialog';
import { PolicyLineRow } from './PolicyLineRow';
import { SectionHeader } from './SectionHeader';
import type { PolicyView } from '@tillerly/contracts/policies/policies.types';

interface LinesSectionProps {
  kind: LineSectionKind;
  view: PolicyView;
  agent: ActorType;
}

// What adds a line to each section, for the tab's agent and those it may also be for.
const ADD: Record<LineSectionKind, (props: LinesSectionProps, label: string) => ReactNode> = {
  command: ({ view, agent }, label) => (
    <AddRuleDialog
      kind="command"
      also={alsoForOf(view, agent, FOR_EVERY_AGENT.command)}
      seed={emptyRuleOf([agent])}
      prominent
      label={label}
    />
  ),
  destination: ({ view, agent }, label) => (
    <AddRuleDialog
      kind="destination"
      also={alsoForOf(view, agent, FOR_EVERY_AGENT.destination)}
      seed={emptyRuleOf([agent])}
      prominent
      label={label}
    />
  ),
  secret: ({ view, agent }) => (
    <AddCommandSecretDialog agent={agent} also={alsoForOf(view, agent, FOR_EVERY_AGENT.secret)} />
  ),
};

// The section's lines, or the sentence that says there is none.
const Lines = ({ kind, view, agent }: LinesSectionProps) => {
  const { t } = useTranslation('policies');
  const lines = linesFor(view, kind, agent);
  if (lines.length === 0) {
    return <p className="text-sm text-muted-foreground">{t(`sections.${kind}.empty`)}</p>;
  }
  return (
    <ul className="flex flex-col divide-y rounded-md border">
      {lines.map((line) => (
        <PolicyLineRow key={line.id} line={line} agent={agent} />
      ))}
    </ul>
  );
};

// A section of the tab's lines of one kind — its commands, its network or its command secrets —: each
// the member's, removable.
export const LinesSection = (props: LinesSectionProps) => {
  const { t } = useTranslation('policies');
  return (
    <section aria-labelledby={`policy-${props.kind}`} className="flex flex-col gap-2">
      <SectionHeader
        id={`policy-${props.kind}`}
        title={t(`sections.${props.kind}.title`)}
        description={t(`sections.${props.kind}.description`)}
        action={ADD[props.kind](props, t(`sections.${props.kind}.add`))}
      />
      <Lines kind={props.kind} view={props.view} agent={props.agent} />
    </section>
  );
};
