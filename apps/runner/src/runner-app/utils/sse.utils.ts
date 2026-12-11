import { Injectable } from '@nestjs/common';
import type { SseRead } from '../runner-app.interface';

// Server-sent events as the Runner's control socket writes them (GET /watch): each event's lines,
// then an empty line. What a chunk ends with before its empty line waits for the next chunk.
@Injectable()
export class SseUtils {
  // The data of each whole event named `name` in the text, and the text left to read.
  split(text: string, name: string): SseRead {
    const blocks = text.split('\n\n');
    const rest = blocks.pop() ?? '';
    const data = blocks
      .map((block) => block.split('\n'))
      .filter((lines) => lines.includes(`event: ${name}`))
      .map((lines) =>
        lines
          .filter((line) => line.startsWith('data: '))
          .map((line) => line.slice('data: '.length))
          .join('\n'),
      );
    return { data, rest };
  }
}
