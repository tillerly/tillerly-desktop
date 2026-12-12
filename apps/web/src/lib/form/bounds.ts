import { z } from 'zod';
import type { Bounds } from '@tillerly/ui/lib/form/bounds';

// An array schema keeps its bounds in its checks: its JSON Schema states them, which only zod reads —
// the plans' forms, the one reader, so it stays the dashboard's while the other bounds are the
// interface's package's (D191).
export const itemsOf = (schema: z.ZodType): Bounds => {
  const { minItems, maxItems } = z.toJSONSchema(schema);
  return { min: minItems ?? 0, max: maxItems ?? Number.POSITIVE_INFINITY };
};
