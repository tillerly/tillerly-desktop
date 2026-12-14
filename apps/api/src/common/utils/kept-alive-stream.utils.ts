import { Injectable } from '@nestjs/common';
import { finalize, interval, map, merge, Subject, takeUntil } from 'rxjs';
import type { KeptAliveStream, KeptAliveStreamInput } from '../common-internal.interface';

// A stream of Server-Sent Events kept alive by a comment until either side closes it (D194): the
// Runner's own (GET /api/runner/events) and its app's notifications (GET /api/runner/notifications)
// are built here, each keeping its own rules — how many a person may hold, what opens and ends them.
// Its events are its first ones, then what is pushed, the comment every keepaliveMs between them;
// `end` closes it from this side, and `closed` is called once, however it closes.
@Injectable()
export class KeptAliveStreamUtils {
  of<E>(input: KeptAliveStreamInput<E>): KeptAliveStream<E> {
    const pushed = new Subject<E>();
    const ended = new Subject<void>();
    return {
      events: merge(
        input.first,
        pushed,
        interval(input.keepaliveMs).pipe(map(() => input.keepalive)),
      ).pipe(takeUntil(ended), finalize(input.closed)),
      push: (event) => pushed.next(event),
      end: () => ended.next(),
    };
  }
}
