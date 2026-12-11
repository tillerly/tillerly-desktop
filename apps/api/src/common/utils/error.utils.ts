import { Injectable } from '@nestjs/common';
import { errorKindSchema } from '../common.validators';

@Injectable()
export class ErrorUtils {
  // What a caught failure says, for a log line.
  messageOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  // What a caught failure is, for a log line that must not say what it says — an email not sent, whose
  // message may name the address: its class, and its code when it has one.
  kindOf(error: unknown): string {
    const kind = errorKindSchema.catch({ name: 'Error', code: '' }).parse(error);
    return `${kind.name} ${kind.code}`.trim();
  }
}
