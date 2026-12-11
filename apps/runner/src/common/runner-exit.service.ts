import { Injectable } from '@nestjs/common';

// The end of the Runner process, asked from inside it : under its service, a Runner with no
// credentials ends rather than print a code nobody reads. main.ts waits for the ask, closes the
// application — its sessions stopped as Ctrl+C stops them — and exits with 0, which its service does
// not start again. Asked twice, the first reason is the one said.
@Injectable()
export class RunnerExitService {
  private settle: (reason: string) => void = () => undefined;
  readonly asked: Promise<string> = new Promise((resolve) => {
    this.settle = resolve;
  });

  request(reason: string): void {
    this.settle(reason);
  }
}
