import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { MAILPIT } from '../../stack/stack.constants';
import type { MailboxMessage, MailpitMessage, MailpitSearch } from './support.interface';

// Development's Mailpit, which the stack's API sends its emails to: a spec reads the mails of
// recipients of its own, never another spec's, so that specs running at once on the shared Mailpit
// never read each other's.

const MAIL_WAIT_MS = 10_000;
const MAIL_POLL_MS = 200;
const CODE_IN_TEXT = /\b(\d{6})\b/;

// Development's Mailpit for the end-to-end specs: a recipient of each spec's own, the mails sent to
// it once they arrive, their count, and the code of six digits a mail carries.
//
// An email of nobody, of this spec alone.
export const recipientOf = (spec: string): string =>
  `e2e-${spec}-${randomUUID().slice(0, 8)}@acme.example`;

const getJson = async <T>(path: string): Promise<T> => {
  const response = await fetch(`${MAILPIT.apiUrl}${path}`);
  if (!response.ok) {
    throw new Error(
      `Mailpit answered ${response.status} to ${path}: is compose.yaml's Mailpit up?`,
    );
  }
  return (await response.json()) as T;
};

// The mails sent to the address so far, newest first, as Mailpit lists them.
const listOf = async (address: string): Promise<MailpitSearch['messages']> =>
  (await getJson<MailpitSearch>(`/search?query=${encodeURIComponent(`to:"${address}"`)}`)).messages;

// The count-th mail sent to the address, once it has arrived; the test fails past MAIL_WAIT_MS.
export const mailTo = async (address: string, count = 1): Promise<MailboxMessage> => {
  const until = Date.now() + MAIL_WAIT_MS;
  let listed = await listOf(address);
  while (listed.length < count && Date.now() < until) {
    await sleep(MAIL_POLL_MS);
    listed = await listOf(address);
  }
  const oldestFirst = listed.slice().reverse();
  const found = oldestFirst.at(count - 1);
  if (found === undefined) {
    throw new Error(`No mail ${count} to ${address} in ${MAIL_WAIT_MS} ms`);
  }
  const message = await getJson<MailpitMessage>(`/message/${found.ID}`);
  return { subject: message.Subject, text: message.Text };
};

// How many mails the address has been sent.
export const mailCountOf = async (address: string): Promise<number> =>
  (await listOf(address)).length;

// The code of six digits of the count-th mail to the address.
export const codeIn = async (address: string, count = 1): Promise<string> => {
  const { text } = await mailTo(address, count);
  const code = CODE_IN_TEXT.exec(text)?.[1];
  if (code === undefined) {
    throw new Error(`The mail ${count} to ${address} names no code`);
  }
  return code;
};
