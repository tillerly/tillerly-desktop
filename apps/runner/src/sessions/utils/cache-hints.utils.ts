import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import {
  CACHE_ALLOWED_ELSEWHERE,
  CODE_CACHES,
  HINTED_LOG_KINDS,
  SANDBOX_REFUSAL,
} from '../sessions.constants';
import type { RunnerEdition } from '../../config/config.types';
import type { CacheHintInput } from '../sessions.interface';

// The hint a session's log is given when the sandbox refused one of the tools' folders of code: the
// caches a confined session writes are the true cache folders only
// (SESSION_CACHES), and a build that needs cargo's sources, go's modules, Maven's repository or what
// npx runs fails on the tool's own refusal. Read in the failed tool's output — the only place a
// refusal reaches the Runner —, each folder once a session: where its person lets this machine's
// sessions write it, knowingly (D206); never opened by the Runner.
@Injectable()
export class CacheHintsUtils {
  // The folders of code a failed tool's output names as refused, not hinted yet in this session; none
  // for another line of the log.
  foldersOf({ kind, text, home, hinted }: CacheHintInput): string[] {
    return HINTED_LOG_KINDS.includes(kind) && SANDBOX_REFUSAL.test(text)
      ? CODE_CACHES.map((folder) => join(home, folder)).filter(
          (folder) => text.includes(folder) && !hinted.includes(folder),
        )
      : [];
  }

  // The one line of the log that says how it is allowed, in the application or, from a checkout, in
  // a terminal.
  messageOf(folder: string, edition: RunnerEdition): string {
    return `The sandbox refused ${folder}, which holds code run later outside it: to let this machine's sessions write it, allow it on this session's page in Tillerly Desktop${CACHE_ALLOWED_ELSEWHERE[edition](folder)}`;
  }
}
