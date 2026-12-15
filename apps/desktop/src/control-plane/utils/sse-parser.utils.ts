import { Injectable } from '@nestjs/common';
import type { ParsedSse, ControlPlaneEvent } from '../control-plane.interface';

// Reads Server-Sent Events (the WHATWG event stream format) from text that arrives in chunks split
// anywhere: the caller keeps the rest it answers, and adds the next chunk to it. Lines end in \n, \r
// or \r\n; a blank line ends an event; a line starting with ':' is a comment (the keep-alive); an
// event without data is not one.
@Injectable()
export class SseParserUtils {
  parse(text: string): ParsedSse {
    // A final \r may be the first half of a \r\n: it waits for the next chunk.
    const pending = text.endsWith('\r') ? '\r' : '';
    const lines = text.slice(0, text.length - pending.length).replace(/\r\n|\r/g, '\n');
    const blocks = lines.split('\n\n');
    const rest = blocks.pop() ?? '';
    return { events: blocks.flatMap((block) => this.eventsOf(block)), rest: `${rest}${pending}` };
  }

  private eventsOf(block: string): ControlPlaneEvent[] {
    const fields = block
      .split('\n')
      .filter((line) => line !== '' && !line.startsWith(':'))
      .map((line) => this.fieldOf(line));
    const data = fields.filter(([name]) => name === 'data').map(([, value]) => value);
    const type = fields.filter(([name]) => name === 'event').at(-1)?.[1] ?? 'message';
    return data.length > 0 ? [{ type, data: data.join('\n') }] : [];
  }

  // "name: value", the one space after the colon not part of the value; a line without a colon is a
  // name with an empty value.
  private fieldOf(line: string): [string, string] {
    const colon = line.indexOf(':');
    return colon === -1
      ? [line, '']
      : [line.slice(0, colon), line.slice(colon + 1).replace(/^ /, '')];
  }
}
