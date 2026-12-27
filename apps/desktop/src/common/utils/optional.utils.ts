import { Injectable } from '@nestjs/common';

// What only some cases have, named instead of a ternary: a list's items, joined with `concat`.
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
}
