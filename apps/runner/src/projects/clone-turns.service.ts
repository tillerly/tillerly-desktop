import { Injectable } from '@nestjs/common';

// One turn at a time on each clone, by its path: its clone, its fetch, the move of its working tree
// and the opening of a ticket's repository from it share its .git, and two sessions — or a session's
// checkout and a tool of another one (D86) — may ask at once. The Runner's process holds the turns,
// and they end with it.
@Injectable()
export class CloneTurnsService {
  // The last turn of each clone: the next one waits for it, whatever its outcome.
  private readonly turns = new Map<string, Promise<void>>();

  // Runs the work once every earlier turn of the clone is over, whatever its outcome.
  inTurn<T>(path: string, work: () => Promise<T>): Promise<T> {
    const turn = (this.turns.get(path) ?? Promise.resolve()).then(work, work);
    this.turns.set(
      path,
      turn.then(
        () => undefined,
        () => undefined,
      ),
    );
    return turn;
  }
}
