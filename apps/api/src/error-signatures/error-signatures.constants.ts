// The longest part of a signature an agent may send: an issue's id, an error's type, a file's path, a
// function's name. A longer one is not a signature but a stack trace pasted.
export const SIGNATURE_PART_MAX_CHARS = 300;
