import { afterEach, describe, expect, test, vi } from 'vitest';
import { copyText } from './clipboard';

// `copyText`, the one way text reaches the clipboard: a browser that gives the page no clipboard
// (plain http) refused in the bundle's words, never the browser's; a text still to be read, which
// the browser will not take as a promise, written once it is read.
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('copyText', () => {
  test('Given a browser that gives the page no clipboard (plain http), when a text is copied, then it is refused in the bundle’s words, never the browser’s', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });

    await expect(copyText('x')).rejects.toThrow(
      'This browser does not let the page copy here: select the text and copy it.',
    );
  });

  test('Given a text still to be read, when the browser refuses it as a promise, then it is written once it is read', async () => {
    const written: string[] = [];
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: {
        write: () => Promise.reject(new Error('not this form')),
        writeText: (text: string) => Promise.resolve(void written.push(text)),
      },
    });
    vi.stubGlobal('ClipboardItem', class {});

    await copyText(Promise.resolve('http://127.0.0.1:5173/join#tok'));

    expect(written).toEqual(['http://127.0.0.1:5173/join#tok']);
  });
});
