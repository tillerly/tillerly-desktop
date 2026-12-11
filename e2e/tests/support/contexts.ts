import { test, type Browser, type BrowserContext } from '@playwright/test';
import { VIDEO_SIZE } from '../../stack/stack.constants';
import { watchAnswers } from './answers';

// A browser of its own beside the test's page — a person signed in as nobody, another member —,
// filmed into the test's folder as the page is: Playwright films only the contexts it makes, and a
// flow whose second half happens here would otherwise leave no video of it (standards-review,
// "Watch the videos"). The answers its pages read are parsed as the page's are (answers.ts, D177).
export const filmedContext = async (browser: Browser): Promise<BrowserContext> => {
  const context = await browser.newContext({
    recordVideo: { dir: test.info().outputDir, size: VIDEO_SIZE },
  });
  watchAnswers(context);
  return context;
};
