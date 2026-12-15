import { Injectable } from '@nestjs/common';

// One run of a task at a time, and one more for what was asked meanwhile: the reports of the
// harnesses, the folder and the worktrees each run with it.
@Injectable()
export class CoalesceUtils {
  // One run of a task at a time. Asked while one runs, it runs once more after it — for what changed
  // meanwhile — however many times it was asked then: every caller gets a run that started after it
  // asked, never one that started before (the dispatcher's dispatchAgain, as a promise).
  coalesced<T>(task: () => Promise<T>): () => Promise<T> {
    let running: Promise<T> | null = null;
    let next: Promise<T> | null = null;
    const start = (): Promise<T> => {
      running = task().finally(() => {
        running = null;
      });
      return running;
    };
    const after = (current: Promise<T>): Promise<T> => {
      next ??= current
        .then(
          () => undefined,
          () => undefined,
        )
        .then(() => {
          next = null;
          return start();
        });
      return next;
    };
    return () => (running ? after(running) : start());
  }
}
