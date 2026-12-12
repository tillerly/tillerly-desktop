import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../common/assert';
import type { AfterAnswer } from '../common/common.interface';
import { Mailer } from '../mailer/mailer.port';
import { MailsUtils } from '../mailer/utils/mails.utils';
import { PasswordResetCodeRefused } from '../one-time-codes/one-time-codes.errors';
import { OneTimeCodesService } from '../one-time-codes/one-time-codes.service';
import { CodeSendsService } from '../rate-limit/code-sends.service';
import type { IssuedSignIn } from '../sign-ins/sign-ins.interface';
import { SignInsService } from '../sign-ins/sign-ins.service';
import type { SignInClient } from '../sign-ins/sign-ins.types';
import { UsersService } from '../users/users.service';
import { PASSWORD_RESET_NOT_SENT } from './password-resets.constants';
import type {
  PasswordResetBody,
  PasswordResetWay,
  UsePasswordResetBody,
} from './password-resets.types';

// A password forgotten: a one-time code of six digits sent to the email (D189), for everyone but a
// super admin, who keeps the platform's link (D116). The answer is 202 at once, and the rest runs after
// it: a person's email is sent the code, any other nothing, and neither shows in the answer nor in its
// timing. The code right, in time, the password is set, every sign-in of the person ended and one
// begun (D115).
@Injectable()
export class PasswordResetsService {
  // What a reset's email is sent, by whether it is a person's: a super admin's, or an email with no
  // account, nothing.
  private readonly ways: Record<PasswordResetWay, (email: string) => Promise<void>> = {
    person: (email) => this.waitForCode(email),
    noPerson: () => Promise.resolve(),
  };

  constructor(
    private readonly codes: OneTimeCodesService,
    private readonly users: UsersService,
    private readonly signIns: SignInsService,
    private readonly sends: CodeSendsService,
    private readonly mailer: Mailer,
    private readonly mails: MailsUtils,
  ) {}

  // Before the answer, only the sends of the email, counted whether it has an account or not.
  ask({ email }: PasswordResetBody): AfterAnswer {
    assertNoRefusal(this.sends.recordSend(email));
    return { run: () => this.send(email), failure: PASSWORD_RESET_NOT_SENT };
  }

  // The password's rules first, so that a code is never told right by a refusal of the password; its
  // hash before the code's transaction. The code right: the password set and every sign-in ended in
  // that transaction, then one begun.
  async use(
    { email, code, password }: UsePasswordResetBody,
    client: SignInClient,
  ): Promise<IssuedSignIn> {
    assertNoRefusal(this.users.passwordRefusalOf(email, password));
    const passwordHash = await this.users.hashOf(password);
    const userId = await this.codes.use(
      { purpose: 'password_reset', email, code, rightWhen: () => Promise.resolve(true) },
      () => this.setPassword(email, passwordHash),
    );
    return this.signIns.begin(userId, client);
  }

  // In the code's transaction: the person of the email — gone or made a super admin since, the code is
  // no use — their password set, every sign-in of theirs ended.
  private async setPassword(email: string, passwordHash: string): Promise<string> {
    const userId = assertFound(
      await this.users.personIdOf(email),
      () => new PasswordResetCodeRefused(),
    );
    await this.signIns.setPasswordEndingAll(userId, passwordHash);
    return userId;
  }

  // After the answer: a person's email sent its code; an email with no account, or a super admin's,
  // nothing.
  private async send(email: string): Promise<void> {
    const way: PasswordResetWay =
      (await this.users.personIdOf(email)) === null ? 'noPerson' : 'person';
    await this.ways[way](email);
  }

  // A new code for the email — one per email, a new one replacing it —, then the code sent.
  private async waitForCode(email: string): Promise<void> {
    const code = await this.codes.issue({ purpose: 'password_reset', email, details: null });
    await this.mailer.send(this.mails.withCode('passwordResetCode', email, code));
  }
}
