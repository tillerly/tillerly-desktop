import { Module } from '@nestjs/common';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import type { MailerSetup } from '../config/config.types';
import { Mailer } from './mailer.port';
import { NoMailer } from './none/no-mailer.adapter';
import { SmtpMailer } from './smtp/smtp-mailer.adapter';
import { MailsUtils } from './utils/mails.utils';

// The adapter of the configuration's mailer (AppConfig.mailer): SMTP online and in development, none on
// a person's machine.
const mailerOf = (setup: MailerSetup): Mailer => {
  switch (setup.kind) {
    case 'smtp':
      return new SmtpMailer(setup);
    case 'none':
      return new NoMailer();
    default: {
      const unknown: never = setup;
      return unknown;
    }
  }
};

// The service's emails: the port and its adapters, SMTP and none.
@Module({
  providers: [
    {
      provide: Mailer,
      useFactory: (config: AppConfig) => mailerOf(config.mailer),
      inject: [APP_CONFIG],
    },
    MailsUtils,
  ],
  exports: [Mailer, MailsUtils],
})
export class MailerModule {}
