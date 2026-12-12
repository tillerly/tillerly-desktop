import { EditorState } from '@codemirror/state';
import { readOnlyExtensionsOf } from '../organisms/editor-extensions';
import type { PlaceholderSpec } from '../organisms/placeholder-marks';
import type { TextChange } from '../organisms/section-outline';

// What the tests of the editor read a text by, which no page calls: the editor's changes applied to a
// string, and the text an editor opened on a text gives back.
//
// The changes applied to a string, as the editor applies them: each in the positions of the text
// before them.
export const applyChanges = (text: string, changes: readonly TextChange[]): string =>
  changes
    .slice()
    .sort((first, second) => second.from - first.from || second.to - first.to)
    .reduce(
      (result, change) => result.slice(0, change.from) + change.insert + result.slice(change.to),
      text,
    );

// The text an editor opened on a text gives back, untouched: what the round-trip test holds. Opened
// as a version is, read only — the reading every editor of a text starts from.
export const openedTextOf = (text: string, spec: PlaceholderSpec): string =>
  EditorState.create({ doc: text, extensions: readOnlyExtensionsOf(text, spec) }).sliceDoc();
