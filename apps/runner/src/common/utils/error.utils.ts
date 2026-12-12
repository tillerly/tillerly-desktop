import { Injectable } from '@nestjs/common';

// What a caught failure says, for the Runner's log lines.
@Injectable()
export class ErrorUtils {
  // What a caught failure says, for a log line.
  messageOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
