import { Inject, Injectable } from '@nestjs/common';
import { assertAffected, assertAffectedOr, assertFound } from '../common/assert';
import type { DomainError } from '../common/domain-error';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { Transactions } from '../prisma/transactions';
import { OneTimeCodeRepository } from './one-time-code.repository';
import { ONE_TIME_CODE_TTL_MS } from './one-time-codes.constants';
import { PasswordResetCodeRefused, RegistrationCodeRefused } from './one-time-codes.errors';
import type { IssueOneTimeCode, OpenOneTimeCode, UseOneTimeCode } from './one-time-codes.interface';
import type { OneTimeCodePurpose } from './one-time-codes.types';
import { OneTimeCodeUtils } from './utils/one-time-code.utils';

// A code of six digits is one aggregate, whatever it is for (D189): a registration's, a password
// reset's. It holds the code's rules once — its HMAC, fifteen minutes, five tries counted in one
// statement, the spent rows deleted at each write — and the flows keep what is theirs: the email that
// carries the code, and what a right code does.
@Injectable()
export class OneTimeCodesService {
  // A wrong code is refused in its flow's words, so the dashboard's two pages keep their own.
  private readonly refusals: Record<OneTimeCodePurpose, () => DomainError> = {
    registration: () => new RegistrationCodeRefused(),
    password_reset: () => new PasswordResetCodeRefused(),
  };

  constructor(
    private readonly codes: OneTimeCodeRepository,
    private readonly utils: OneTimeCodeUtils,
    private readonly transactions: Transactions,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // A new code for the purpose and email, replacing the one it had, after the expired and spent ones
  // are deleted: the code, for the flow's own email to carry, and only its HMAC kept.
  async issue({ purpose, email, details }: IssueOneTimeCode): Promise<string> {
    const at = new Date();
    const code = this.utils.newCode();
    await this.codes.deleteSpent(at);
    await this.codes.save({
      purpose,
      email,
      details,
      codeHash: this.hashOf(code),
      expiresAt: new Date(at.getTime() + ONE_TIME_CODE_TTL_MS),
    });
    return code;
  }

  // A code typed back. Every try is counted first, in one statement, so that codes typed at once count
  // each other; the code wrong, or what the flow asks not holding, is refused, the fifth leaving the row
  // spent and deleted at once. Right, in one transaction: the row consumed — two uses at once, one wins —
  // and the flow's step, which joins it; a refusal of the step undoes both.
  async use<T>(input: UseOneTimeCode, step: (open: OpenOneTimeCode) => Promise<T>): Promise<T> {
    const at = new Date();
    const codeHash = this.hashOf(input.code);
    const refusal = this.refusals[input.purpose];
    await this.codes.deleteSpent(at);
    const open = assertFound(await this.codes.attempt(input.purpose, input.email, at), refusal);
    await assertAffectedOr(await this.rightTries(input, open, codeHash), async () => {
      await this.codes.deleteSpent(at);
      return refusal();
    });
    return this.transactions.run(async () => {
      assertAffected(await this.codes.consume(open.id, codeHash), refusal);
      return step(open);
    });
  }

  // 1 when the code is the row's and what the flow asks holds, 0 otherwise: a registration's password
  // that is not the one registered is a wrong try, as a wrong code is.
  private async rightTries(
    input: UseOneTimeCode,
    open: OpenOneTimeCode,
    codeHash: string,
  ): Promise<number> {
    const codes = await this.codes.countWithCode(open.id, codeHash);
    return (await input.rightWhen(open)) ? codes : 0;
  }

  private hashOf(code: string): string {
    return this.utils.hashOf(code, this.config.tokenKey);
  }
}
