import 'reflect-metadata';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { describe, expect, test } from 'vitest';
import { APP_CONFIG } from '../../src/config/app-config';
import type { AppConfig } from '../../src/config/config.interface';
import type { MailerSetup } from '../../src/config/config.types';
import { MailerModule } from '../../src/mailer/mailer.module';
import { Mailer } from '../../src/mailer/mailer.port';
import { NoMailer } from '../../src/mailer/none/no-mailer.adapter';
import { SmtpMailer } from '../../src/mailer/smtp/smtp-mailer.adapter';
import { TEST_SMTP_URL } from '../common/test-config';

// The mailer the configuration names (AppConfig.mailer): SMTP online and in development, none on a
// person's machine. Nothing is sent: the SMTP transport connects at each send.
const mailerOf = async (mailer: MailerSetup): Promise<Mailer> => {
  @Global()
  @Module({
    providers: [{ provide: APP_CONFIG, useValue: { mailer } as AppConfig }],
    exports: [APP_CONFIG],
  })
  class ConfigProbeModule {}

  const moduleRef = await Test.createTestingModule({
    imports: [ConfigProbeModule, MailerModule],
  }).compile();
  return moduleRef.get(Mailer);
};

describe('MailerModule', () => {
  test('Given an SMTP server, when the Mailer is asked, then it is the SMTP adapter', async () => {
    expect(
      await mailerOf({ kind: 'smtp', smtpUrl: TEST_SMTP_URL, mailFrom: 'tillerly@acme.example' }),
    ).toBeInstanceOf(SmtpMailer);
  });

  test("Given no mailer, on a person's machine, when the Mailer is asked, then it is none, and a send reaching it is refused, saying nothing of the mail", async () => {
    const mailer = await mailerOf({ kind: 'none' });

    expect(mailer).toBeInstanceOf(NoMailer);
    await expect(
      mailer.send({ to: 'ada@acme.example', subject: 'Your code', text: '123456' }),
    ).rejects.toThrow(/sends no email/);
    await expect(
      mailer.send({ to: 'ada@acme.example', subject: 'Your code', text: '123456' }),
    ).rejects.not.toThrow(/ada@acme|123456/);
  });
});
