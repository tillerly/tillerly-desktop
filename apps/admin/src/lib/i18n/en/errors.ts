// The sentence the control panel shows for a refusal, by its code. A refusal shows the API's own
// English message, which carries the names and values of the refusal (CONTEXT.md, Decisions); a code
// is here only when its refusal has none, and its sentence says what the person does next — the
// service busy with others' work at that instant (D122).
export const errors = {
  BUSY_TRY_AGAIN: 'The service is busy with other work right now. Try again in a moment.',
} as const;
