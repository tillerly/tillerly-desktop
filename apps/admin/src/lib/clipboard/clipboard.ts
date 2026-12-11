import { i18n } from '@/lib/i18n/i18n';

// The one way text reaches the clipboard. Outside a secure context (a plain-http address that is not
// this machine) the browser has none: the failure is said in the bundle's words. A text still to be
// read from the API is handed over as a promise within the click, which is how Safari keeps the
// gesture; a browser that refuses that form gets the text once it is read.
export const copyText = async (text: string | Promise<string>): Promise<void> => {
  const clipboard = navigator.clipboard as Clipboard | undefined;
  if (clipboard === undefined) {
    throw new Error(i18n.t('common:clipboard.unavailable'));
  }
  const pending = Promise.resolve(text);
  const viaItem =
    typeof ClipboardItem === 'undefined'
      ? Promise.reject(new Error('no ClipboardItem'))
      : clipboard.write([
          new ClipboardItem({
            'text/plain': pending.then((value) => new Blob([value], { type: 'text/plain' })),
          }),
        ]);
  await viaItem.catch(async () => clipboard.writeText(await pending));
};
