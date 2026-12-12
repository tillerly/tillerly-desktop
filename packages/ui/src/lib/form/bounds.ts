// The bounds a sentence beside a refused field states, read from the contract's schema rather than
// restated: "of {{min}} to {{max}} characters". None is no bound. Each reads the few fields a zod
// schema exposes, so the package needs no library of validation (D191).
//
// A type, not an interface: the issue tables read it as a record of numbers.
export type Bounds = { min: number; max: number };

// What a string schema says of its longest value (zod's string schema: null when unbounded).
export interface StringMaxLength {
  maxLength: number | null;
}

// What a string schema says of its length, both ends.
export interface StringLength extends StringMaxLength {
  minLength: number | null;
}

// What a number schema says of its range (zod's number schema: null when unbounded).
export interface NumberRange {
  minValue: number | null;
  maxValue: number | null;
}

// The bound of a string schema a sentence can quote: "at most {{max}} characters".
export const maxLengthOf = (schema: StringMaxLength): { max: number } => ({
  max: schema.maxLength ?? Number.POSITIVE_INFINITY,
});

// A string schema's length, as the sentences state it.
export const lengthOf = (schema: StringLength): Bounds => ({
  min: schema.minLength ?? 0,
  max: schema.maxLength ?? Number.POSITIVE_INFINITY,
});

// The bounds of a number schema.
export const boundsOf = (schema: NumberRange): Bounds => ({
  min: schema.minValue ?? Number.NEGATIVE_INFINITY,
  max: schema.maxValue ?? Number.POSITIVE_INFINITY,
});
