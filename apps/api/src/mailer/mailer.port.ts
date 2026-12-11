import type { Mail } from './mailer.interface';

// What sends the service's emails: one adapter, SMTP, with any provider behind it — Mailpit in
// development and in the end-to-end tests. A port at the edge of the process: the core names no
// transport, and the tests stand a double in its place (FakeMailer). It is called after the answer
// (AfterAnswerUtils), and never logs what it sends: a code is a secret, an address a person's
// (CLAUDE.md, "No secret leaves its use").
export abstract class Mailer {
  // Sends the mail; a failure rejects, and its caller logs what it is, never what it says.
  abstract send(mail: Mail): Promise<void>;
}
