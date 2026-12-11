import { Injectable } from '@nestjs/common';
import type { JsonText, JsonValueColumn } from '../common.interface';

// The JSON the API reads: a jsonb column the database parsed, a text — a file, a body, a command's
// output. Never throws.
@Injectable()
export class JsonUtils {
  // Reads a jsonb column, which the database parsed: the fallback when it is null or of another shape,
  // so one bad row never breaks a page.
  parseValue<T>({ value, schema, fallback }: JsonValueColumn<T>): T {
    const result = schema.safeParse(value);
    return result.success ? result.data : fallback;
  }

  // Parses a text that must hold JSON of one shape: null when it does not, or when there is no
  // text. Never throws, because the error of JSON.parse quotes what it read.
  parseText<T>({ text, schema }: JsonText<T>): T | null {
    if (text === null) {
      return null;
    }
    try {
      const result = schema.safeParse(JSON.parse(text));
      return result.success ? result.data : null;
    } catch {
      return null;
    }
  }
}
