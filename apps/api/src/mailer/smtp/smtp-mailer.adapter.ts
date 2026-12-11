import { createTransport, type Transporter } from 'nodemailer';
import type { SmtpMailerSetup } from '../../config/config.interface';
import type { Mail } from '../mailer.interface';
import { Mailer } from '../mailer.port';

// The SMTP adapter of the Mailer: nodemailer over TILLERLY_SMTP_URL, from TILLERLY_MAIL_FROM. The
// transport connects at each send, never at the start: a server down refuses a mail, not the service.
export class SmtpMailer extends Mailer {
  private readonly transport: Transporter;

  constructor(private readonly setup: SmtpMailerSetup) {
    super();
    this.transport = createTransport(setup.smtpUrl);
  }

  async send(mail: Mail): Promise<void> {
    await this.transport.sendMail({
      from: this.setup.mailFrom,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
    });
  }
}
