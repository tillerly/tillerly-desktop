import { ALL_TOOLS } from '@tillerly/contracts/policies/policies.constants';
import { i18n } from '@/lib/i18n/i18n';
import type { ConnectorToolsView } from '@tillerly/contracts/policies/policies.types';

// The tool picker (D155): a connector's tools, read from its server, each a checkbox — those the
// agent already has checked and locked —, every tool of a custom server, and what the page says when
// its server could not be read.

export interface PickerLine {
  name: string;
  label: string;
  // The agent has it already: the code gives it, or a rule of the member's does.
  held: boolean;
  checked: boolean;
}

// The checkboxes: every tool of a custom server first, then the server's tools — and a tool ticked
// that the server did not list (a refused one, Allow's) —, each once.
export const pickerLinesOf = (
  answer: ConnectorToolsView,
  held: readonly string[],
  picked: readonly string[],
): PickerLine[] => {
  const every = answer.allToolsAllowed ? [ALL_TOOLS] : [];
  const names = Array.from(new Set(every.concat(answer.tools, picked)));
  return names.map((name) => ({
    name,
    label: name === ALL_TOOLS ? i18n.t('policies:picker.every') : name,
    held: held.includes(name) || held.includes(ALL_TOOLS),
    checked: held.includes(name) || held.includes(ALL_TOOLS) || picked.includes(name),
  }));
};

// What the picker says of where its tools come from, a sentence each: why its server could not be
// read, then that the list is the code's; nothing when the server answered.
export const pickerNotesOf = (answer: ConnectorToolsView): string[] => {
  const why: string[] = [answer.miss].flatMap((miss) =>
    miss === null
      ? []
      : [i18n.t(`policies:picker.misses.${miss}`, { message: answer.message ?? '' })],
  );
  const integration: string[] =
    answer.source === 'integration' ? [i18n.t('policies:picker.integration')] : [];
  return why.concat(integration);
};

// The ticked tools once one is checked or unchecked.
export const toggledTools = (picked: readonly string[], name: string): string[] =>
  picked.includes(name) ? picked.filter((other) => other !== name) : picked.concat(name);
