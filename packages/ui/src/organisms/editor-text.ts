// What a Markdown editor knows of its text, whatever the application (D178). A text with Windows line
// breaks keeps them: the editor joins its lines with them, and its owner reads the text
// with them (`state.sliceDoc()`), so that opening it changes no byte.

export const CRLF = '\r\n';

export const holdsCrlf = (text: string): boolean => text.includes(CRLF);

// Where the cursor is, as a status line says it: its line and its column, from 1.
export interface CursorPosition {
  line: number;
  column: number;
}
