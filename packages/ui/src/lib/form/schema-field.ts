import type { ReactNode } from 'react';
import type { FieldIssues } from './field-issues';

// What a field of a schema-checked form decides (D191), apart from what draws it: the ids that tie its
// control to its description and to its refusal, and the frame it is drawn in.
//
// The fields a form refused at its last submit and their sentences, as a `SchemaField` reads them:
// what `useSchemaForm` answers, or a form that holds its refusal itself.
export interface SchemaFields<F extends string> {
  invalid: ReadonlySet<string>;
  issues: FieldIssues<F>;
}

// What a field hands its control: the id its label points at, the name the body field and the focus
// find it by, whether it is refused, and the ids of what describes it.
export interface SchemaControl {
  id: string;
  name: string;
  invalid: boolean;
  describedBy: string | undefined;
}

// What a control is described by, beside its label.
export interface ControlNotes {
  described: boolean;
  refused: boolean;
}

export const descriptionIdOf = (id: string): string => `${id}-description`;

export const refusalIdOf = (id: string): string => `${id}-refusal`;

// The description and, while the field is refused, its sentence: a screen reader back on the control
// reads both after its label. None when there is neither.
export const describedByOf = (id: string, notes: ControlNotes): string | undefined => {
  const ids = [
    notes.described ? descriptionIdOf(id) : null,
    notes.refused ? refusalIdOf(id) : null,
  ].filter((note) => note !== null);
  return ids.length === 0 ? undefined : ids.join(' ');
};

export const controlOf = (id: string, name: string, notes: ControlNotes): SchemaControl => ({
  id,
  name,
  invalid: notes.refused,
  describedBy: describedByOf(id, notes),
});

// How a field is framed: a label tied to its one control, a legend over a group of controls (a list
// of checkboxes), or nothing, a control that names itself (an aria-label) in a layout of its own.
export type FieldFrame = 'label' | 'legend' | 'bare';

export interface FrameWords {
  label: ReactNode;
  legend: ReactNode;
}

export const frameOf = (words: FrameWords): FieldFrame => {
  if (words.legend !== undefined) {
    return 'legend';
  }
  return words.label === undefined ? 'bare' : 'label';
};
