import { Injectable } from '@nestjs/common';
import type { JsonColumn, JsonText } from '../common.interface';

// The JSON the API and the Runner read: a column of a row, a file, a command's output. Never throws.
@Injectable()
export class JsonUtils {
  // Parses a JSON column. A malformed value gives the fallback, so one bad row never breaks a page.
  parseColumn<T>({ value, schema, fallback }: JsonColumn<T>): T {
    if (value === null) {
      return fallback;
    }
    try {
      const result = schema.safeParse(JSON.parse(value));
      return result.success ? result.data : fallback;
    } catch {
      return fallback;
    }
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
