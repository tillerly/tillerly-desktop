import type {
  LocalPerson,
  NewSuperAdmin,
  NewUser,
  UserCredentials,
  UserInput,
} from './users.interface';
import type { UserKind, UserProfile } from './users.types';

// The users (D27): a person, by their email, with their password (D115).
export abstract class UserRepository {
  // Creates the user when no row has its id; an existing one is left as it is.
  abstract ensure(user: UserInput): Promise<void>;

  // A person who joins: the user written, its id; null when a user has the email already. Joins the
  // transaction open in the call (Transactions).
  abstract create(user: NewUser): Promise<string | null>;

  // The person of a person's machine (D185): the user written, its id; null when a user has the email
  // already. Joins the transaction open in the call.
  abstract createLocalPerson(person: LocalPerson): Promise<string | null>;

  // What kind of user this is, by their id or their email: a person for an email no row has.
  abstract kindOf(userId: string): Promise<UserKind>;
  abstract kindOfEmail(email: string): Promise<UserKind>;

  // A super admin written, their profile; null when a user has the email already.
  abstract createSuperAdmin(superAdmin: NewSuperAdmin): Promise<UserProfile | null>;

  // A super admin's profile; null for a user who is none, or no user.
  abstract findSuperAdmin(userId: string): Promise<UserProfile | null>;

  // The user of this email, as stored: trimmed and in lower case; null for an email no row has.
  abstract idOf(email: string): Promise<string | null>;

  // The person of the email, never a super admin: whose password a code sent there resets.
  abstract personIdOf(email: string): Promise<string | null>;

  // The user of this email and the hash of their password; null for an email no row has.
  abstract credentialsOf(email: string): Promise<UserCredentials | null>;

  // Replaces the hash of the user's password; the number of users changed. Joins the transaction
  // open in the call.
  abstract setPasswordHash(userId: string, passwordHash: string): Promise<number>;

  // The email of the user, as stored: trimmed and in lower case (users_email_normalized); null for
  // a user no row has.
  abstract emailOf(userId: string): Promise<string | null>;

  abstract profileOf(userId: string): Promise<UserProfile | null>;
}
