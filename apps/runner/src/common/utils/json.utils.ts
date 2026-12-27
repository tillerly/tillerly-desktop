import { Injectable } from '@nestjs/common';
import type { JsonText } from '../common.interface';

// The JSON the Runner reads: a file, a command's output. Never throws.
@Injectable()
export class JsonUtils {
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
