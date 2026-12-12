import { isHttpUrl } from '@/lib/http-url';

// Agents write URLs in their messages (the "create PR" link, for one): those parts become links.
const URL_SPLIT = /(https?:\/\/\S+)/g;

// A message of a human action as its text and its http(s) URLs, in their order: what Work shows as
// links (a part is a URL by `isHttpUrl`).
export interface MessagePart {
  kind: 'text' | 'url';
  text: string;
  // Where the part starts in the message: what tells two equal parts apart.
  at: number;
}

// A message as its text and its http(s) URLs, in their order. Anything that is not http(s) stays
// text, so a javascript: URL never becomes a link.
export const messagePartsOf = (message: string): MessagePart[] =>
  message.split(URL_SPLIT).reduce<{ parts: MessagePart[]; at: number }>(
    ({ parts, at }, text) => ({
      parts: text === '' ? parts : [...parts, { kind: isHttpUrl(text) ? 'url' : 'text', text, at }],
      at: at + text.length,
    }),
    { parts: [], at: 0 },
  ).parts;
