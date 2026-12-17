// What a Markdown editor knows of its text, whatever the application (D178). A text with Windows
// line breaks keeps them: the editor joins its lines with them, and its owner reads the text with
// them (`state.sliceDoc()`), so that opening it changes no byte.
export const CRLF = '\r\n';

export const holdsCrlf = (text: string): boolean => text.includes(CRLF);

const LINE_BREAKS = /\r\n|\r|\n/g;

// A text as the editor's positions read it: one character for any line break, as its document's
// `toString()` gives it. What is computed on a text its owner holds (`sliceDoc()`, a Windows line break
// two characters) and applied to the editor is computed on this one.
export const editorTextOf = (text: string): string => text.replace(LINE_BREAKS, '\n');

// A text to put into an editor, its line breaks the editor's own (`state.lineBreak`): an editor told
// to join its lines with Windows line breaks reads any other as a character of the line.
export const withLineBreaksOf = (text: string, lineBreak: string): string =>
  text.replace(LINE_BREAKS, lineBreak);

// Where the cursor is, as a status line says it: its line and its column, from 1.
export interface CursorPosition {
  line: number;
  column: number;
}
