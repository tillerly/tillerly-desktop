import type { ServerResponse } from 'node:http';
import type { CaseTable } from '../../common/utils/cases.types';
import type { CasesUtils } from '../../common/utils/cases.utils';
import { JSON_TYPE } from '../http.constants';
import type { EmptyAnswer, JsonAnswer, RefusalAnswer } from '../http.interface';
import type { FakeAnswer, RefusalField } from '../http.types';

// How an answer is written on the response, by its kind: JSON, no body, or a stream it opens.
export class ResponsesUtils {
  private readonly writers: CaseTable<FakeAnswer, 'kind', ServerResponse, void> = {
    json: (answer, response) => this.json(response, answer),
    empty: (answer, response) => this.empty(response, answer),
    stream: (answer, response) => answer.open(response),
  };

  constructor(private readonly cases: CasesUtils) {}

  write(response: ServerResponse, answer: FakeAnswer): void {
    this.cases.handle(this.writers, 'kind', answer, response);
  }

  // A refusal as the API answers it: { code, message }, the issues of a body refused, and what the
  // refusal says beside them.
  refusal(response: ServerResponse, refusal: RefusalAnswer): void {
    const issues: RefusalField[] = refusal.issues === null ? [] : [['issues', refusal.issues]];
    const body = Object.fromEntries(
      Array.of<RefusalField>(['code', refusal.code], ['message', refusal.message]).concat(
        issues,
        refusal.details.map((detail): RefusalField => [detail.name, detail.value]),
      ),
    );
    this.json(response, { kind: 'json', status: refusal.status, body, headers: new Map() });
  }

  private json(response: ServerResponse, answer: JsonAnswer): void {
    this.headersOn(response, answer.headers);
    response.writeHead(answer.status, { 'Content-Type': JSON_TYPE });
    response.end(JSON.stringify(answer.body));
  }

  private empty(response: ServerResponse, answer: EmptyAnswer): void {
    this.headersOn(response, answer.headers);
    response.writeHead(answer.status);
    response.end();
  }

  private headersOn(response: ServerResponse, headers: ReadonlyMap<string, string>): void {
    for (const [name, value] of headers) response.setHeader(name, value);
  }
}
