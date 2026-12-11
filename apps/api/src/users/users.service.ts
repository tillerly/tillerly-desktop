import { Injectable } from '@nestjs/common';
import type { PasswordIsEmail } from './users.errors';
import type { DeveloperInput, LocalPerson, NewSuperAdmin, NewUser } from './users.interface';
import type { UserKind, UserProfile } from './users.types';
import { UserMapper } from './user.mapper';
import { UserRepository } from './user.repository';
import { PasswordUtils } from './utils/password.utils';

// The users' use cases: who a sign-in names, a person who joins, a super admin the platform makes, the
// person of the development seed. The users API (D36) waits for Phase 2.
@Injectable()
export class UsersService {
  constructor(
    private readonly users: UserRepository,
    private readonly mapper: UserMapper,
    private readonly passwords: PasswordUtils,
  ) {}

  // The person of the development seed (D33), made at the first start with the email of that
  // start; a later start leaves them as they are.
  async ensureDeveloper(developer: DeveloperInput): Promise<void> {
    await this.users.ensure(this.mapper.toDeveloper(developer));
  }

  // The password a user signs in with, set as it is given: the development seed's person's, from
  // TILLERLY_DEV_PASSWORD, at every start of development.
  async setPassword(userId: string, password: string): Promise<void> {
    await this.users.setPasswordHash(userId, await this.passwords.hash(password));
  }

  // The user whose email and password a sign-in sends; null for any other pair, an email with no user
  // included, in the same time (PasswordUtils.userWhosePasswordIs).
  async userWithPassword(email: string, password: string): Promise<string | null> {
    return this.passwords.userWhosePasswordIs(await this.users.credentialsOf(email), password);
  }

  // A password's hash, made before, set as the user's password: from a password link, or a change of
  // the person's. Joins the transaction open in the call.
  async setPasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.users.setPasswordHash(userId, passwordHash);
  }

  // Why a password cannot be a person's; null when it can. Its length is the body's schema's.
  passwordRefusalOf(email: string, password: string): PasswordIsEmail | null {
    return this.passwords.refusalOf(email, password);
  }

  // A password's hash, made before the unit of work that writes it, so that none waits for scrypt.
  async hashOf(password: string): Promise<string> {
    return this.passwords.hash(password);
  }

  // A person who joins (D115): the user's id; null when the email has a user already. Joins the
  // transaction open in the call.
  async create(user: NewUser): Promise<string | null> {
    return this.users.create(user);
  }

  // The person of a person's machine (D185), made by the first local sign-in: the user's id; null
  // when the email has a user already. Joins the transaction open in the call.
  async createLocalPerson(person: LocalPerson): Promise<string | null> {
    return this.users.createLocalPerson(person);
  }

  // What kind of user this is (D116): a super admin's sign-in is shorter, their wrong passwords count
  // stricter. An email no row has is a person's.
  async kindOf(userId: string): Promise<UserKind> {
    return this.users.kindOf(userId);
  }

  async kindOfEmail(email: string): Promise<UserKind> {
    return this.users.kindOfEmail(email);
  }

  // A super admin the platform makes (D116): their profile; null when the email has a user.
  async createSuperAdmin(superAdmin: NewSuperAdmin): Promise<UserProfile | null> {
    return this.users.createSuperAdmin(superAdmin);
  }

  async superAdminOf(userId: string): Promise<UserProfile | null> {
    return this.users.findSuperAdmin(userId);
  }

  // Whether a password is the one a hash was made of: a registration's, typed again at its code.
  async passwordMatches(password: string, passwordHash: string): Promise<boolean> {
    return this.passwords.matches(password, passwordHash);
  }

  // Whose password a code sent to the email resets: a person's, never a super admin's, who
  // keeps the platform's link (D116); null for an email with no such account.
  async personIdOf(email: string): Promise<string | null> {
    return this.users.personIdOf(email);
  }

  // Whether a person of this email has an account: an invitation's link asks them to sign in, else to
  // join (D115); a registration sends it "you already have an account".
  async hasAccount(email: string): Promise<boolean> {
    return (await this.users.idOf(email)) !== null;
  }

  async emailOf(userId: string): Promise<string | null> {
    return this.users.emailOf(userId);
  }

  async profileOf(userId: string): Promise<UserProfile | null> {
    return this.users.profileOf(userId);
  }
}
