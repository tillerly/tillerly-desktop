import { setTimeout as sleep } from 'node:timers/promises';
import type { Mail } from '../../src/mailer/mailer.interface';
import { Mailer } from '../../src/mailer/mailer.port';

// How long a test waits for a mail sent after its answer, and how often it looks.
const MAIL_WAIT_MS = 5_000;
const MAIL_POLL_MS = 20;

// A code of six digits in a mail's text.
const CODE_IN_TEXT = /\b(\d{6})\b/;

// What nodemailer rejects with when the server refuses the recipient: its message names the address.
class SmtpRefusal extends Error {
  readonly code = 'EENVELOPE';

  constructor(to: string) {
    super(`Can't send mail - all recipients were rejected: <${to}>`);
    this.name = 'SmtpRefusal';
  }
}

// The Mailer of the tests: it keeps every mail it is given, in order, and sends none; told to
// refuse, it rejects as an SMTP server that refused would, with an address in its message — which the
// log must never repeat.
export class FakeMailer extends Mailer {
  private sent: Mail[] = [];
  private refusing = false;

  async send(mail: Mail): Promise<void> {
    if (this.refusing) {
      throw new SmtpRefusal(mail.to);
    }
    this.sent = this.sent.concat(mail);
  }

  refuse(refusing: boolean): void {
    this.refusing = refusing;
  }

  // Every mail sent to the address so far.
  to(address: string): Mail[] {
    return this.sent.filter((mail) => mail.to === address);
  }

  // The count-th mail sent to the address, once it is sent; the test fails past MAIL_WAIT_MS.
  async waitFor(address: string, count = 1): Promise<Mail> {
    const until = Date.now() + MAIL_WAIT_MS;
    while (this.to(address).length < count && Date.now() < until) {
      await sleep(MAIL_POLL_MS);
    }
    const mail = this.to(address).at(count - 1);
    if (mail === undefined) {
      throw new Error(`No mail ${count} to ${address} in ${MAIL_WAIT_MS} ms`);
    }
    return mail;
  }

  // The code of the count-th mail to the address.
  async codeFor(address: string, count = 1): Promise<string> {
    const text = (await this.waitFor(address, count)).text;
    const code = CODE_IN_TEXT.exec(text)?.[1];
    if (code === undefined) {
      throw new Error(`The mail ${count} to ${address} names no code`);
    }
    return code;
  }
}
