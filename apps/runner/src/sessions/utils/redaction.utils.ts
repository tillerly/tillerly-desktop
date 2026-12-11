import { Injectable } from '@nestjs/common';
import type { ResultEvent } from '../../protocol/runs/runs.types';
import { REDACTED_MIN_CHARS } from '../sessions.constants';

// What a session's log never says (D153): the value of each of its command secrets, written as
// its variable wherever it appears — a line the harness printed, its detail, the last line of its
// errors, its summary, the commands it was denied, a Permission request's target and detail. A value
// shorter than REDACTED_MIN_CHARS is left: it would hide ordinary words. A value is found as it is and
// as JSON escapes it (a quote, a backslash, a control character): a tool's arguments, a line of
// stream-json, carry it escaped.
@Injectable()
export class RedactionUtils {
  redact(text: string, values: Readonly<Record<string, string>>): string {
    return Object.entries(values)
      .filter(([, value]) => value.length >= REDACTED_MIN_CHARS)
      .flatMap(([variable, value]) =>
        Array.from(new Set([value, JSON.stringify(value).slice(1, -1)])).map((form) => ({
          variable,
          form,
        })),
      )
      .reduce((redacted, { variable, form }) => redacted.replaceAll(form, `$${variable}`), text);
  }

  redactOptional(
    text: string | undefined,
    values: Readonly<Record<string, string>>,
  ): string | undefined {
    return text === undefined ? undefined : this.redact(text, values);
  }

  // The outcome a harness printed, its summary — the agent's last words, which the API keeps — without
  // a value of its command secrets.
  redactedResult(result: ResultEvent, values: Readonly<Record<string, string>>): ResultEvent {
    return {
      type: result.type,
      isError: result.isError,
      subtype: result.subtype,
      durationMs: result.durationMs,
      numTurns: result.numTurns,
      costUsd: result.costUsd,
      summary: this.redactOptional(result.summary, values),
      permissionDenials: result.permissionDenials.map((denial) => this.redact(denial, values)),
    };
  }
}
