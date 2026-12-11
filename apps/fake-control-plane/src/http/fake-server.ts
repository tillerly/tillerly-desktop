import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { REFUSAL_CODES, STATUS } from './http.constants';
import { FakeAnswerInvalid, FakeRefusal } from './http.errors';
import type { FakeRequest, RefusalAnswer } from './http.interface';
import type { DesktopMinimumService } from '../desktop-versions/desktop-minimum.service';
import type { LocalAccessUtils } from './utils/local-access.utils';
import type { RouterService } from './router.service';
import type { ResponsesUtils } from './utils/responses.utils';

// The fake's HTTP server, on 127.0.0.1 only: a request read whole, admitted by the local access policy
// (LocalAccessUtils), its route found by the router, its
// answer written — a refusal as the API answers one, the fake's own mistake as a 500 that says it.
export class FakeServer {
  private readonly server: Server;

  constructor(
    private readonly router: RouterService,
    private readonly responses: ResponsesUtils,
    private readonly access: LocalAccessUtils,
    private readonly desktopMinimum: DesktopMinimumService,
  ) {
    this.server = createServer((request, response) => {
      this.answer(request, response).catch((error: unknown) => this.failed(response, error));
    });
  }

  listen(port: number): Promise<number> {
    return new Promise((resolve) => {
      this.server.listen(port, '127.0.0.1', () => {
        const address = this.server.address();
        resolve(typeof address === 'object' && address !== null ? address.port : port);
      });
    });
  }

  close(): Promise<void> {
    this.server.closeAllConnections();
    return new Promise((resolve) => this.server.close(() => resolve()));
  }

  private async answer(message: IncomingMessage, response: ServerResponse): Promise<void> {
    const request = await this.requestOf(message);
    this.access.assertAdmitted(request);
    this.desktopMinimum.assertSupported(request);
    const matched = this.router.match(request.method, request.path);
    if (matched === null) {
      throw new FakeRefusal(
        STATUS.notFound,
        REFUSAL_CODES.noRoute,
        `Cannot ${request.method} ${request.path}`,
      );
    }
    this.responses.write(response, await matched.route.handle(request, matched));
  }

  private async requestOf(message: IncomingMessage): Promise<FakeRequest> {
    const url = new URL(message.url ?? '/', 'http://127.0.0.1');
    const chunks: Buffer[] = [];
    for await (const chunk of message) chunks.push(Buffer.from(chunk as Uint8Array));
    return {
      method: message.method ?? 'GET',
      path: url.pathname,
      query: url.searchParams,
      headers: message.headers,
      bodyText: Buffer.concat(chunks).toString('utf8'),
    };
  }

  private failed(response: ServerResponse, error: unknown): void {
    const refusal = this.refusalOf(error);
    // The fake holds no secret: its own failure is printed whole, for whoever develops against it.
    if (refusal.status === STATUS.internal) console.error(error);
    if (!response.headersSent) this.responses.refusal(response, refusal);
  }

  // A refusal in its own words; the fake's mistake in its; anything else, without its cause.
  private refusalOf(error: unknown): RefusalAnswer {
    if (error instanceof FakeRefusal) {
      return {
        status: error.status,
        code: error.code,
        message: error.message,
        issues: error.issues,
        details: error.details,
      };
    }
    const message = error instanceof FakeAnswerInvalid ? error.message : 'Internal error';
    return {
      status: STATUS.internal,
      code: REFUSAL_CODES.internal,
      message,
      issues: null,
      details: [],
    };
  }
}
