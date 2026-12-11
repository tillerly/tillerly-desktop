import { Inject, Injectable } from '@nestjs/common';
import { assertAffected, assertAffectedOr, assertFound, assertNoRefusal } from '../common/assert';
import type { AfterAnswer } from '../common/common.interface';
import { ONE_TIME_CODE_TTL_MS } from '../common/common.constants';
import { OneTimeCodeUtils } from '../common/utils/one-time-code.utils';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { ConnectorsService } from '../connectors/connectors.service';
import { Mailer } from '../mailer/mailer.port';
import { MailsUtils } from '../mailer/utils/mails.utils';
import { Transactions } from '../prisma/transactions';
import { CodeSendsService } from '../rate-limit/code-sends.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { ENTITLEMENT_GIVER } from '../entitlements/entitlements.constants';
import { SignInsService } from '../sign-ins/sign-ins.service';
import { TenantsService } from '../tenants/tenants.service';
import { UsersService } from '../users/users.service';
import { RegistrationRepository } from './registration.repository';
import { REGISTRATION_NOT_SENT } from './registrations.constants';
import { RegistrationCodeRefused } from './registrations.errors';
import type {
  OpenRegistration,
  RegistrationAsked,
  VerifiedRegistration,
} from './registrations.interface';
import type {
  RegistrationBody,
  RegistrationWay,
  VerifyRegistrationBody,
} from './registrations.types';
import type { SignInClient } from '../sign-ins/sign-ins.types';

// A person's own way to an account (D174): their email, name and password wait in a
// registration for a code of six digits sent to the email; the code right, in time, the user, their
// own tenant and a sign-in are made in one transaction. The answer is 202 at once, and the rest runs
// after it: whether the email has an account — then it is sent "you already have an account"
// instead — never shows in the answer nor in its timing.
@Injectable()
export class RegistrationsService {
  // What a registration's email is sent, by whether it has an account.
  private readonly ways: Record<RegistrationWay, (asked: RegistrationAsked) => Promise<void>> = {
    withoutAccount: (asked) => this.waitForCode(asked),
    withAccount: ({ body }) =>
      this.mailer.send(this.mails.withoutCode('accountExists', body.email)),
  };

  constructor(
    private readonly registrations: RegistrationRepository,
    private readonly users: UsersService,
    private readonly tenants: TenantsService,
    private readonly signIns: SignInsService,
    private readonly entitlements: EntitlementsService,
    private readonly connectors: ConnectorsService,
    private readonly codes: OneTimeCodeUtils,
    private readonly sends: CodeSendsService,
    private readonly mailer: Mailer,
    private readonly mails: MailsUtils,
    private readonly transactions: Transactions,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // Before the answer, only what reads the request alone — the password's rules, the sends of the
  // email —; the work after it.
  register(body: RegistrationBody): AfterAnswer {
    assertNoRefusal(this.users.passwordRefusalOf(body.email, body.password));
    assertNoRefusal(this.sends.recordSend(body.email));
    return { run: () => this.send(body), failure: REGISTRATION_NOT_SENT };
  }

  // Every code typed counts a try first, in one statement, so that codes typed at once count each
  // other. The code right with the password registered, in time: the registration used, the user, their own tenant and a
  // sign-in, the user online. Wrong, refused, the fifth leaving it spent and deleted at once.
  async verify(
    { email, code, password }: VerifyRegistrationBody,
    client: SignInClient,
  ): Promise<VerifiedRegistration> {
    const at = new Date();
    const codeHash = this.codes.hashOf(code, this.config.tokenKey);
    await this.registrations.deleteSpent(at);
    const registration = assertFound(
      await this.registrations.attempt(email, at),
      () => new RegistrationCodeRefused(),
    );
    await assertAffectedOr(await this.rightTries(registration, codeHash, password), async () => {
      await this.registrations.deleteSpent(at);
      return new RegistrationCodeRefused();
    });
    const { userId, owner } = await this.transactions.run(async () => {
      assertAffected(
        await this.registrations.consume(registration.id, codeHash),
        () => new RegistrationCodeRefused(),
      );
      // An account made meanwhile with the email, by an invitation's join: the code is no use.
      const created = assertFound(
        await this.users.create({
          email: registration.email,
          name: registration.name,
          passwordHash: registration.passwordHash,
        }),
        () => new RegistrationCodeRefused(),
      );
      // A person who registers is online.
      await this.entitlements.give(created, ENTITLEMENT_GIVER.registration);
      return { userId: created, owner: await this.tenants.makePersonal(created) };
    });
    await this.connectors.welcome([owner]);
    return { view: { tenantId: owner.tenantId }, signIn: await this.signIns.begin(userId, client) };
  }

  // 1 when the code and the password are both the registration's, 0 otherwise: a password that
  // is not the one registered is a wrong try, as a wrong code is.
  private async rightTries(
    registration: OpenRegistration,
    codeHash: string,
    password: string,
  ): Promise<number> {
    const codes = await this.registrations.countWithCode(registration.id, codeHash);
    return (await this.users.passwordMatches(password, registration.passwordHash)) ? codes : 0;
  }

  // After the answer: the expired and spent registrations deleted, then the email's way.
  private async send(body: RegistrationBody): Promise<void> {
    const at = new Date();
    await this.registrations.deleteSpent(at);
    const way: RegistrationWay = (await this.users.hasAccount(body.email))
      ? 'withAccount'
      : 'withoutAccount';
    await this.ways[way]({ body, at });
  }

  // The registration saved with a new code — one per email, a new one replacing it —, then its code
  // sent; the password's hash, never the password.
  private async waitForCode({ body, at }: RegistrationAsked): Promise<void> {
    const code = this.codes.newCode();
    await this.registrations.save({
      email: body.email,
      name: body.name,
      passwordHash: await this.users.hashOf(body.password),
      codeHash: this.codes.hashOf(code, this.config.tokenKey),
      expiresAt: new Date(at.getTime() + ONE_TIME_CODE_TTL_MS),
    });
    await this.mailer.send(this.mails.withCode('registrationCode', body.email, code));
  }
}
