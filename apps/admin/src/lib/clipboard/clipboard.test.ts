import { afterEach, describe, expect, test, vi } from 'vitest';
import { copyText } from './clipboard';

// `copyText`: a browser that gives the page no clipboard refuses in the bundle's words, never its
// own; a link still to be read, which the browser refuses as a promise, is written once it is read.

afterEach(() => {
  vi.unstubAllGlobals();
});

// A navigator as the browser gives it, but its clipboard.
const navigatorWith = (clipboard: Partial<Clipboard> | undefined): Navigator =>
  ({ clipboard, languages: navigator.languages }) as unknown as Navigator;

describe('copyText', () => {
  test('Given a browser that gives the page no clipboard (plain http), when a text is copied, then it is refused in the bundle’s words, never the browser’s', async () => {
    vi.stubGlobal('navigator', navigatorWith(undefined));

    await expect(copyText('x')).rejects.toThrow(
      'This browser does not let the page copy here: select the text and copy it.',
    );
  });

  test('Given a link still to be read, when the browser refuses it as a promise, then it is written once it is read', async () => {
    const written: string[] = [];
    vi.stubGlobal(
      'navigator',
      navigatorWith({
        write: () => Promise.reject(new Error('not this form')),
        writeText: (text: string) => Promise.resolve(void written.push(text)),
      }),
    );
    vi.stubGlobal('ClipboardItem', class {});

    await copyText(Promise.resolve('http://127.0.0.1:5173/join#tok'));

    expect(written).toEqual(['http://127.0.0.1:5173/join#tok']);
  });
});
