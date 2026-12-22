import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { ErrorUtils } from '../common/utils/error.utils';
import { Desktop } from './desktop/desktop.port';
import { APP_OPTIONS, APPLE_SILICON_RELEASES_URL } from './runner-app.constants';
import type { AppOptions } from './runner-app.types';
import { AppWordsUtils } from './utils/app-words.utils';

// The Intel build started on Apple silicon (D233): Rosetta translates every process of it, and its
// window waits seconds on a click. At each such start a system's dialog says so and offers the Apple
// silicon version — Download opens the feed's latest release in the person's browser; Not now, the
// default, keeps this one. Asked beside the start, never before it: the application runs either way.
@Injectable()
export class AppTranslationService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AppTranslationService.name);

  // What the person's answer does: Download opens the release; Not now nothing.
  private readonly answers: Readonly<Record<`${boolean}`, () => Promise<void>>> = {
    true: () => this.desktop.openExternal(APPLE_SILICON_RELEASES_URL),
    false: () => Promise.resolve(),
  };

  constructor(
    private readonly desktop: Desktop,
    private readonly words: AppWordsUtils,
    private readonly errors: ErrorUtils,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.options.translated) {
      return;
    }
    void this.offer().catch((error: unknown) =>
      this.logger.warn(
        `The Apple silicon version was not offered: ${this.errors.messageOf(error)}`,
      ),
    );
  }

  // The question, then what its answer does.
  async offer(): Promise<void> {
    const download = await this.desktop.ask(this.words.translatedQuestion());
    await this.answers[`${download}`]();
  }
}
