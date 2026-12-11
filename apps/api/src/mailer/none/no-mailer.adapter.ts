import { Mailer } from '../mailer.port';

// The Mailer of the API on a person's machine: no SMTP server is read there, and
// every route that sends an email — a registration, a password reset — is refused before it would.
// A send reaching it is a bug: it rejects, saying nothing of the mail.
export class NoMailer extends Mailer {
  send(): Promise<void> {
    return Promise.reject(new Error("This API sends no email: it runs on a person's machine."));
  }
}
