import { Injectable } from '@nestjs/common';

// The first line of a text that says something: generic code of the application's own (D96).
@Injectable()
export class TextUtils {
  // The first line of a text that says something, trimmed — what a command's output or a failure
  // says first —; empty when no line does.
  firstLine(text: string): string {
    return (
      text
        .split('\n')
        .map((line) => line.trim())
        .find((line) => line !== '') ?? ''
    );
  }
}
