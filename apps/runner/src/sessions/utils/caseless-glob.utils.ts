import { Injectable } from '@nestjs/common';

// A name's glob made blind to case: each letter outside a character class becomes a class of its
// two cases, `.env` → `.[eE][nN][vV]`; a class is kept as it is written. macOS's disk is blind to
// case, and Claude Code's `claudeMdExcludes` is not — on 2.1.280, `@.ENV` loads a clone's `.env`
// past `**/.env`; its `Read(...)` rules and its sandbox hold `.ENV`, and are written from the same
// rows all the same, so that the three forms agree.
@Injectable()
export class CaselessGlobUtils {
  // A character class, kept whole: the odd parts of a split on it.
  private readonly characterClass = /(\[[^\]]*\])/;
  private readonly letter = /[a-z]/gi;

  of(glob: string): string {
    return glob
      .split(this.characterClass)
      .map((part, index) => (index % 2 === 1 ? part : this.lettersOf(part)))
      .join('');
  }

  private lettersOf(part: string): string {
    return part.replace(this.letter, (one) => `[${one.toLowerCase()}${one.toUpperCase()}]`);
  }
}
