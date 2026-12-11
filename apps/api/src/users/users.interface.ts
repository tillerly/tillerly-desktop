// A user written when it is missing.
export interface UserInput {
  id?: string;
  subject: string;
  email: string;
  name: string;
}

// The person of the development seed: its subject and its name are derived from its email.
export interface DeveloperInput {
  id: string;
  email: string;
}

// A person who joins with an invitation's link (D115): their email is the invitation's, their password
// already hashed (PasswordUtils), so that no transaction waits for scrypt.
export interface NewUser {
  email: string;
  name: string;
  passwordHash: string;
}

// The person of a person's machine (D185), made by the first local sign-in: the system's user,
// named by their username, with no password — they never type one.
export interface LocalPerson {
  email: string;
  name: string;
  subject: string;
}

// What a sign-in is checked against: the user of an email, and the hash of their password, null until
// they choose one.
export interface UserCredentials {
  id: string;
  passwordHash: string | null;
}

// A super admin the platform makes (D116): their email and name; their password is chosen from a
// password link.
export interface NewSuperAdmin {
  email: string;
  name: string;
}
