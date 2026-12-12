import { z } from 'zod';

// The bounds a sentence beside a refused field states, read from the contract's schema rather than
// restated: "of {{min}} to {{max}} characters". None is no bound.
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
export const boundsOf = ({
  minValue,
  maxValue,
}: {
  minValue: number | null;
  maxValue: number | null;
}): Bounds => ({
  min: minValue ?? Number.NEGATIVE_INFINITY,
  max: maxValue ?? Number.POSITIVE_INFINITY,
});

// An array schema keeps its bounds in its checks: its JSON Schema states them.
export const itemsOf = (schema: z.ZodType): Bounds => {
  const { minItems, maxItems } = z.toJSONSchema(schema);
  return { min: minItems ?? 0, max: maxItems ?? Number.POSITIVE_INFINITY };
};
