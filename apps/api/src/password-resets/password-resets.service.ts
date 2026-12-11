import { Inject, Injectable } from '@nestjs/common';
import { assertAffected, assertAffectedOr, assertFound, assertNoRefusal } from '../common/assert';
import type { AfterAnswer } from '../common/common.interface';
import { ONE_TIME_CODE_TTL_MS } from '../common/common.constants';
import { OneTimeCodeUtils } from '../common/utils/one-time-code.utils';
import { OptionalUtils } from '../common/utils/optional.utils';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { Mailer } from '../mailer/mailer.port';
import { MailsUtils } from '../mailer/utils/mails.utils';
import { Transactions } from '../prisma/transactions';
import { CodeSendsService } from '../rate-limit/code-sends.service';
import type { IssuedSignIn } from '../sign-ins/sign-ins.interface';
import { SignInsService } from '../sign-ins/sign-ins.service';
import { UsersService } from '../users/users.service';
import { PasswordResetRepository } from './password-reset.repository';
import { PASSWORD_RESET_NOT_SENT } from './password-resets.constants';
import { PasswordResetCodeRefused } from './password-resets.errors';
import type { PasswordResetAsked } from './password-resets.interface';
import type { PasswordResetBody, UsePasswordResetBody } from './password-resets.types';
import type { SignInClient } from '../sign-ins/sign-ins.types';

// A password forgotten: a code of six digits sent to the email, for everyone but a super admin,
// who keeps the platform's link (D116). The answer is 202 at once, and the rest runs after it:
// a person's email is sent the code, any other nothing, and neither shows in the answer nor in its
// timing. The code right, in time, the password is set, every sign-in of the person ended and one
// begun (D115).
@Injectable()
export class PasswordResetsService {
  constructor(
    private readonly resets: PasswordResetRepository,
    private readonly users: UsersService,
    private readonly signIns: SignInsService,
    private readonly codes: OneTimeCodeUtils,
    private readonly sends: CodeSendsService,
    private readonly mailer: Mailer,
    private readonly mails: MailsUtils,
    private readonly optional: OptionalUtils,
    private readonly transactions: Transactions,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // Before the answer, only the sends of the email, counted whether it has an account or not.
  ask({ email }: PasswordResetBody): AfterAnswer {
    assertNoRefusal(this.sends.recordSend(email));
    return { run: () => this.send(email), failure: PASSWORD_RESET_NOT_SENT };
  }

  // The password's rules first, so that a code is never told right by a refusal of the password.
  async use(
    { email, code, password }: UsePasswordResetBody,
    client: SignInClient,
  ): Promise<IssuedSignIn> {
    assertNoRefusal(this.users.passwordRefusalOf(email, password));
    const at = new Date();
    const codeHash = this.codes.hashOf(code, this.config.tokenKey);
    await this.resets.deleteSpent(at);
    const userId = assertFound(
      await this.users.personIdOf(email),
      () => new PasswordResetCodeRefused(),
    );
    // Every code typed counts a try first, in one statement, so that codes typed at once count each
    // other; the fifth wrong one leaves the reset spent, deleted at once.
    const reset = assertFound(
      await this.resets.attempt(userId, at),
      () => new PasswordResetCodeRefused(),
    );
    await assertAffectedOr(await this.resets.countWithCode(reset.id, codeHash), async () => {
      await this.resets.deleteSpent(at);
      return new PasswordResetCodeRefused();
    });
    const passwordHash = await this.users.hashOf(password);
    await this.transactions.run(async () => {
      assertAffected(
        await this.resets.consume(reset.id, codeHash),
        () => new PasswordResetCodeRefused(),
      );
      await this.users.setPasswordHash(userId, passwordHash);
      await this.signIns.endAllOf(userId);
    });
    return this.signIns.begin(userId, client);
  }

  // After the answer: the expired and spent resets deleted, then a person's email sent its code;
  // an email with no account, or a super admin's, nothing.
  private async send(email: string): Promise<void> {
    const at = new Date();
    await this.resets.deleteSpent(at);
    for (const userId of this.optional.listOf(await this.users.personIdOf(email))) {
      await this.waitForCode({ email, userId, at });
    }
  }

  // The reset saved with a new code — one per person, a new one replacing it —, then its code sent.
  private async waitForCode({ email, userId, at }: PasswordResetAsked): Promise<void> {
    const code = this.codes.newCode();
    await this.resets.save({
      userId,
      codeHash: this.codes.hashOf(code, this.config.tokenKey),
      expiresAt: new Date(at.getTime() + ONE_TIME_CODE_TTL_MS),
    });
    await this.mailer.send(this.mails.withCode('passwordResetCode', email, code));
  }
}
