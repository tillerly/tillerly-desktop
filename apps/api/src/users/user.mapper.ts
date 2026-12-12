import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { UserCredentialsRow, UserProfileRow } from './prisma/prisma-user.types';
import { DEVELOPMENT_SUBJECT_PREFIX } from './users.constants';
import type {
  DeveloperInput,
  LocalPerson,
  NewSuperAdmin,
  NewUser,
  UserCredentials,
  UserInput,
} from './users.interface';
import type { UserKind, UserProfile } from './users.types';

// The users between their rows and the service: a profile, the credentials of a sign-in, what each
// kind of user is written as — the development seed's person, a person who joins, the person of a
// person's machine, a super admin —, and a user's kind read from their platform role.
export const userProfileSelect = {
  id: true,
  name: true,
  email: true,
} satisfies Prisma.UserSelect;

// The one select that reads a password's hash: a sign-in's check, and nothing else.
export const userCredentialsSelect = {
  id: true,
  passwordHash: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UserMapper {
  // The person of the development seed: no identity provider gave its subject, and its email
  // names it until a profile gives a name.
  toDeveloper({ id, email }: DeveloperInput): UserInput {
    return { id, subject: `${DEVELOPMENT_SUBJECT_PREFIX}${email}`, email, name: email };
  }

  toCreateData(user: UserInput): Prisma.UserCreateInput {
    return { id: user.id, subject: user.subject, email: user.email, name: user.name };
  }

  // A person who joins has no subject: no identity provider knows them (D115).
  toNewUserData({ email, name, passwordHash }: NewUser): Prisma.UserCreateInput {
    return { email, name, passwordHash };
  }

  // The person of a person's machine: their system's user as subject, no password (D185).
  toLocalPersonData({ email, name, subject }: LocalPerson): Prisma.UserCreateInput {
    return { email, name, subject };
  }

  // A super admin has no subject and no password yet: a password link sets it.
  toSuperAdminData({ email, name }: NewSuperAdmin): Prisma.UserCreateInput {
    return { email, name, platformRole: 'super_admin' };
  }

  // A user with no platform role, or none at all, is a person (D35).
  toKind(row: { platformRole: 'super_admin' | null } | null): UserKind {
    return row?.platformRole ?? 'person';
  }

  toCredentials(row: UserCredentialsRow): UserCredentials {
    return { id: row.id, passwordHash: row.passwordHash };
  }

  toProfile(row: UserProfileRow): UserProfile {
    return { id: row.id, name: row.name, email: row.email };
  }
}
