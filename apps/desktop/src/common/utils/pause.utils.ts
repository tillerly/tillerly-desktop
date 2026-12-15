import { Injectable } from '@nestjs/common';

// Waiting, as the Runner waits between two connections or two attempts of a report, or for a
// stopped process group to go.
@Injectable()
export class PauseUtils {
  for(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Until a check holds, looked at again every everyMs: a wait with no end of its own — what waits
  // ends with its process, as a service waiting for a locked keychain does when it is stopped.
  async until(holds: () => boolean, everyMs: number): Promise<void> {
    while (!holds()) {
      await this.for(everyMs);
    }
  }
}
