import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../common/assert';
import type { AfterAnswer } from '../common/common.interface';
import { ConnectorsService } from '../connectors/connectors.service';
import { ENTITLEMENT_GIVER } from '../entitlements/entitlements.constants';
import { Mailer } from '../mailer/mailer.port';
import { MailsUtils } from '../mailer/utils/mails.utils';
import { RegistrationCodeRefused } from '../one-time-codes/one-time-codes.errors';
import type {
  OpenOneTimeCode,
  RegistrationDetails,
} from '../one-time-codes/one-time-codes.interface';
import { OneTimeCodesService } from '../one-time-codes/one-time-codes.service';
import type { BornPerson } from '../people/people.interface';
import { PeopleService } from '../people/people.service';
import { CodeSendsService } from '../rate-limit/code-sends.service';
import { SignInsService } from '../sign-ins/sign-ins.service';
import type { SignInClient } from '../sign-ins/sign-ins.types';
import { UsersService } from '../users/users.service';
import { REGISTRATION_NOT_SENT } from './registrations.constants';
import type { VerifiedRegistration } from './registrations.interface';
import type {
  RegistrationBody,
  RegistrationWay,
  VerifyRegistrationBody,
} from './registrations.types';

// A person's own way to an account (D174): their email, name and password wait with a one-time code of
// six digits sent to the email (D189); the code right, in time, the user, their own tenant and a
// sign-in are made. The answer is 202 at once, and the rest runs after it: whether the email has an
// account — then it is sent "you already have an account" instead — never shows in the answer nor in
// its timing.
@Injectable()
export class RegistrationsService {
  // What a registration's email is sent, by whether it has an account.
  private readonly ways: Record<RegistrationWay, (body: RegistrationBody) => Promise<void>> = {
    withoutAccount: (body) => this.waitForCode(body),
    withAccount: (body) => this.mailer.send(this.mails.withoutCode('accountExists', body.email)),
  };

  constructor(
    private readonly codes: OneTimeCodesService,
    private readonly users: UsersService,
    private readonly people: PeopleService,
    private readonly signIns: SignInsService,
    private readonly connectors: ConnectorsService,
    private readonly sends: CodeSendsService,
    private readonly mailer: Mailer,
    private readonly mails: MailsUtils,
  ) {}

  // Before the answer, only what reads the request alone — the password's rules, the sends of the
  // email —; the work after it.
  register(body: RegistrationBody): AfterAnswer {
    assertNoRefusal(this.users.passwordRefusalOf(body.email, body.password));
    assertNoRefusal(this.sends.recordSend(body.email));
    return { run: () => this.send(body), failure: REGISTRATION_NOT_SENT };
  }

  // The code right with the password registered, in time: the user and their own tenant made with the
  // code used, then a sign-in. A password that is not the one registered is a wrong try, as a wrong
  // code is.
  async verify(
    { email, code, password }: VerifyRegistrationBody,
    client: SignInClient,
  ): Promise<VerifiedRegistration> {
    const { userId, owner } = await this.codes.use(
      {
        purpose: 'registration',
        email,
        code,
        rightWhen: (open) =>
          this.users.passwordMatches(password, this.detailsOf(open).passwordHash),
      },
      (open) => this.make(open),
    );
    await this.connectors.welcome([owner]);
    return { view: { tenantId: owner.tenantId }, signIn: await this.signIns.begin(userId, client) };
  }

  // In the code's transaction: the person, online, and their own tenant (D199). An account made
  // meanwhile with the email, by an invitation's join: the code is no use.
  private async make(open: OpenOneTimeCode): Promise<BornPerson> {
    const details = this.detailsOf(open);
    return assertFound(
      await this.people.make(
        { email: open.email, name: details.name, passwordHash: details.passwordHash },
        ENTITLEMENT_GIVER.registration,
      ),
      () => new RegistrationCodeRefused(),
    );
  }

  // A registration's code carries its details, held by one_time_codes_details_by_purpose.
  private detailsOf(open: OpenOneTimeCode): RegistrationDetails {
    return assertFound(open.details, () => new RegistrationCodeRefused());
  }

  // After the answer: the email's way, by whether it has an account.
  private async send(body: RegistrationBody): Promise<void> {
    const way: RegistrationWay = (await this.users.hasAccount(body.email))
      ? 'withAccount'
      : 'withoutAccount';
    await this.ways[way](body);
  }

  // A new code for the email — one per email, a new one replacing it — with the name and the
  // password's hash, never the password; then the code sent.
  private async waitForCode(body: RegistrationBody): Promise<void> {
    const code = await this.codes.issue({
      purpose: 'registration',
      email: body.email,
      details: { name: body.name, passwordHash: await this.users.hashOf(body.password) },
    });
    await this.mailer.send(this.mails.withCode('registrationCode', body.email, code));
  }
}
