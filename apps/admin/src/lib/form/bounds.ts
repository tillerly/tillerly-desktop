// The bound a sentence beside a refused field states, read from the contract's schema rather than
// restated: "at most {{max}} characters".
//
// What a string schema says of its longest value (zod's string schema: null when unbounded).
export interface StringMaxLength {
  maxLength: number | null;
}

export const maxLengthOf = (schema: StringMaxLength): { max: number } => ({
  max: schema.maxLength ?? Number.POSITIVE_INFINITY,
});
