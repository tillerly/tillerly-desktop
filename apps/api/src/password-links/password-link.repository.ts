import type { NewPasswordLink, OpenPasswordLink } from './password-links.interface';

// The password links: only the open ones, one per person, by their token's hash.
export abstract class PasswordLinkRepository {
  // The person's link written, replacing the one they had: one per person (password_links.user_id).
  abstract replace(link: NewPasswordLink): Promise<void>;

  // The link of a token's hash while it is open at `at`; null for none or one past its end.
  abstract findOpen(tokenHash: string, at: Date): Promise<OpenPasswordLink | null>;

  // The link of this token's hash deleted while open at `at`: the number deleted, 1 for the one use, 0
  // when another use, its end or a new link replacing it came first. Joins the transaction open in the
  // call (Transactions).
  abstract use(tokenHash: string, at: Date): Promise<number>;

  // The person's link deleted, if they have one: their deactivation. Joins the transaction open in the
  // call.
  abstract deleteOf(userId: string): Promise<void>;
}
