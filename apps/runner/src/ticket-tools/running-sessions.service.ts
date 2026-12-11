import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import type { RunningSession } from './ticket-tools.interface';

// The sessions this Runner runs now, by their run token: what its MCP server answers a session with
// (D86) — the repositories of its tickets, and what stops their git when it is cancelled. A session is
// held from when its working area is there until its harness is over; the Runner's sessions end with
// its process, and so does what it holds. Each change is told, for the Runner app (D157).
@Injectable()
export class RunningSessionsService {
  private readonly sessions = new Map<string, RunningSession>();
  readonly changed = new Subject<void>();

  hold(runToken: string, session: RunningSession): void {
    this.sessions.set(runToken, session);
    this.changed.next();
  }

  release(runToken: string): void {
    this.sessions.delete(runToken);
    this.changed.next();
  }

  // The sessions it runs now, in the order they started.
  list(): RunningSession[] {
    return Array.from(this.sessions.values());
  }

  // The session of a token; null for one this Runner does not run now.
  of(runToken: string): RunningSession | null {
    return this.sessions.get(runToken) ?? null;
  }

  // The folders of the slots a session runs in now, which it writes: the listing of the worktrees
  // reads none of them.
  slotDirs(): Set<string> {
    return new Set(
      [...this.sessions.values()].flatMap((session) =>
        session.slotDir === null ? [] : [session.slotDir],
      ),
    );
  }
}
