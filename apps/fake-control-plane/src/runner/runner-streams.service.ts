import type { ServerResponse } from 'node:http';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import {
  KEEPALIVE_COMMENT,
  KEEPALIVE_EVERY_MS,
  RUNNER_CODES,
  RUNNER_MESSAGES,
  STREAM_HEADERS,
} from './runner.constants';
import type { OpenStream, StreamEvent } from './runner.interface';
import { RunnerEvents } from './runner-events.port';

// The open streams of the persons' Runners (D172): GET /api/runner/events, one per person — a second
// is refused 409 RUNNER_ALREADY_CONNECTED, as the API refuses it —, a keep-alive comment every
// RUNNER_KEEPALIVE_MS, an event written as `event: <type>` and its JSON `data:`. Greeted once its
// hello came: jobs go to a greeted stream only.
export class RunnerStreamsService extends RunnerEvents {
  private readonly streams = new Map<string, OpenStream>();

  open(userId: string, response: ServerResponse): void {
    if (this.streams.has(userId)) {
      throw new FakeRefusal(
        STATUS.conflict,
        RUNNER_CODES.alreadyConnected,
        RUNNER_MESSAGES.alreadyConnected,
      );
    }
    response.writeHead(STATUS.ok, STREAM_HEADERS);
    response.write(KEEPALIVE_COMMENT);
    const keepAlive = setInterval(() => response.write(KEEPALIVE_COMMENT), KEEPALIVE_EVERY_MS);
    keepAlive.unref();
    this.streams.set(userId, { userId, response, greeted: false });
    response.on('close', () => {
      clearInterval(keepAlive);
      if (this.streams.get(userId)?.response === response) this.streams.delete(userId);
    });
  }

  // Its hello came: jobs may go to it now.
  greet(userId: string): void {
    const stream = this.streams.get(userId);
    if (stream !== undefined)
      this.streams.set(userId, { userId, response: stream.response, greeted: true });
  }

  isGreeted(userId: string): boolean {
    return this.streams.get(userId)?.greeted ?? false;
  }

  isOpen(userId: string): boolean {
    return this.streams.has(userId);
  }

  push(userId: string, event: StreamEvent): boolean {
    const stream = this.streams.get(userId);
    if (stream === undefined) return false;
    stream.response.write(`event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
    return true;
  }

  // Its Runner revoked or replaced: its stream closed from this side.
  end(userId: string): void {
    this.streams.get(userId)?.response.end();
    this.streams.delete(userId);
  }

  endAll(): void {
    for (const userId of Array.from(this.streams.keys())) this.end(userId);
  }
}
