import { Injectable } from '@nestjs/common';
import type { PresentFields } from '../common.types';

// What only some cases have, named instead of a ternary: a list's items, joined with `concat`.
// `presentFields` and `fieldsWhen` are merged with a spread by the code written before the no-spread
// rule, and go with the last of those merges: new code writes the field.
@Injectable()
export class OptionalUtils {
  // The value as a list: one item when it is there, none when it is null or undefined.
  listOf<T>(value: T | null | undefined): T[] {
    return value === null || value === undefined ? [] : [value];
  }

  // The items when the condition holds, none otherwise.
  itemsWhen<T>(holds: boolean, items: readonly T[]): T[] {
    return holds ? Array.from(items) : [];
  }

  // The fields whose value is there: one that is null or undefined is left out, never written as such.
  presentFields<T extends object>(fields: T): PresentFields<T> {
    return Object.fromEntries(
      Object.entries(fields).filter(([, value]) => value !== null && value !== undefined),
    ) as PresentFields<T>;
  }

  // The fields when the condition holds, none otherwise.
  fieldsWhen<T extends object>(holds: boolean, fields: T): Partial<T> {
    return holds ? fields : {};
  }
}
