import { Injectable } from '@nestjs/common';
import { CUT_MARKER } from '../common.constants';

@Injectable()
export class TextUtils {
  // A text at most max characters long: one longer ends with CUT_MARKER, within the bound.
  cut(text: string, max: number): string {
    return text.length > max ? `${text.slice(0, max - CUT_MARKER.length)}${CUT_MARKER}` : text;
  }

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
