import { Injectable } from '@nestjs/common';
import { JsonUtils } from '../../common/utils/json.utils';
import { runnerRefusalSchema } from '../../protocol/runs/remote-runner/remote-runner.validators';
import { NULL_CHARACTER } from '../control-plane.constants';
import type { RunnerRefusal } from '../control-plane.types';

// The JSON of the Runner's requests to the API (HttpControlPlane): what it sends — its hello, its
// reports, a run's log lines and result, its pairing — with no null character in any text, and what a
// refusal answers.
@Injectable()
export class ControlPlaneBodyUtils {
  constructor(private readonly json: JsonUtils) {}

  // A body as JSON, each of its texts without U+0000, which the API refuses (PostgreSQL stores it in
  // no text): a line a command printed, a session's text, sent without it rather than refused whole.
  sentOf(body: object): string {
    return JSON.stringify(body, (_key: string, value: unknown) =>
      typeof value === 'string' ? value.replaceAll(NULL_CHARACTER, '') : value,
    );
  }

  // The code and the message of a refusal, as the API answers one; none for a body of another shape —
  // a proxy's page — or for no body.
  refusalOf(text: string): RunnerRefusal | null {
    return this.json.parseText({ text, schema: runnerRefusalSchema });
  }
}
