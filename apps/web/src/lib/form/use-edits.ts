import { useState } from 'react';

// What a form holds: only the fields the member changed, over the values it started from or the
// record chosen in a detail pane, so that a field nobody touched follows what is read again.
//
// The values with one field changed: a copy, the field written on it (no spread: the shape stays
// the one the caller typed, every other field as it was).
export const withField = <T extends object, K extends keyof T>(
  values: T,
  field: K,
  value: T[K],
): T => {
  const next = structuredClone(values);
  next[field] = value;
  return next;
};

// What is left of a form's edits once those sent are saved: a field changed since it was sent keeps what
// was typed; every other goes back to the start, where it follows what is read again. Compared by what
// they say: an edit of one field copies the others.
const unsavedOf = <T extends object>(current: T, sent: T, start: T): T =>
  (Object.keys(current) as (keyof T)[])
    .filter((field) => JSON.stringify(current[field]) !== JSON.stringify(sent[field]))
    .reduce((left, field) => withField(left, field, current[field]), start);

// What a form holds: its values from the start given, each field changed on its own. Over what the
// API answered, the start is no edits (a Partial): a field nobody touched follows what is read
// again. reset goes back to the start: the form discarded. saved does what follows a save, given the edits
// it sent: what was typed while it was on its way stays.
export const useEdits = <T extends object>(start: T) => {
  const [edits, setEdits] = useState<T>(start);

  const edit =
    <K extends keyof T>(field: K) =>
    (value: T[K]) =>
      setEdits((current) => withField(current, field, value));

  const reset = (next: T = start) => setEdits(next);
  const saved = (sent: T) => setEdits((current) => unsavedOf(current, sent, start));

  return { edits, edit, reset, saved };
};

interface KeyedEdits<T> {
  key: string | null;
  edits: Partial<T>;
}

// The same, for the form of the record chosen in a detail pane: held by the page, so a
// sheet closed keeps them; another record chosen (another key) starts from none — what is saved.
export const useKeyedEdits = <T extends object>(key: string | null) => {
  const [state, setState] = useState<KeyedEdits<T>>({ key, edits: {} });
  // Another record chosen: its form starts from what is saved (React's state reset on a change of
  // what it belongs to, during the render).
  if (state.key !== key) {
    setState({ key, edits: {} });
  }
  const edits: Partial<T> = state.key === key ? state.edits : {};

  const edit =
    <K extends keyof T>(field: K) =>
    (value: T[K]) =>
      setState((current) => ({
        key,
        edits: withField<Partial<T>, K>(current.edits, field, value),
      }));

  // Only the record's own: a save that ends after another record was chosen leaves its form alone.
  const reset = () => setState((current) => (current.key === key ? { key, edits: {} } : current));

  const saved = (sent: Partial<T>) =>
    setState((current) =>
      current.key === key
        ? { key, edits: unsavedOf<Partial<T>>(current.edits, sent, {}) }
        : current,
    );

  return { edits, edit, reset, saved };
};

export type KeyedEditing<T extends object> = ReturnType<typeof useKeyedEdits<T>>;
