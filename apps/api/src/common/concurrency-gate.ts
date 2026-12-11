// At most `limit` tasks at once, the others waiting their turn in the order they came: what one task
// costs the machine — a password's scrypt, its CPU and its memory (D122) — stays bounded whatever
// arrives together. A task that fails gives its turn to the next as one that succeeds does.
export class ConcurrencyGate {
  private running = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(private readonly limit: number) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.turn();
    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private turn(): Promise<void> {
    if (this.running < this.limit) {
      this.running += 1;
      return Promise.resolve();
    }
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  // The turn passes to the first waiting, still counted as running; else it is given back.
  private release(): void {
    const next = this.waiting.shift();
    if (next) {
      next();
      return;
    }
    this.running -= 1;
  }
}
