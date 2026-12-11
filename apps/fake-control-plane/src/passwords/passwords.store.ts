import type { EmailUtils } from '../common/utils/email.utils';
import type { AcmeWorld } from '../world/acme-world';
import { COLLEAGUE } from '../world/world.constants';
import { EXAMPLE_PASSWORD_LINK_TOKEN } from './passwords.constants';

// The secrets that open a password before any sign-in: the password links open, by their
// token, to whose user; the resets asked, by email, to their code. No tenant's: forgotten by a reset
// of the world, the example's link open again.
export class PasswordsStore {
  private links = new Map<string, string>();
  private resets = new Map<string, string>();

  constructor(
    world: AcmeWorld,
    private readonly emails: EmailUtils,
  ) {
    world.onReset(() => this.reset());
    this.reset();
  }

  openLink(token: string, userId: string): void {
    this.links.set(token, userId);
  }

  linkUser(token: string): string | undefined {
    return this.links.get(token);
  }

  // A link used: it opens nothing again.
  closeLink(token: string): void {
    this.links.delete(token);
  }

  askReset(email: string, code: string): void {
    this.resets.set(this.emails.keyOf(email), code);
  }

  resetCode(email: string): string | undefined {
    return this.resets.get(this.emails.keyOf(email));
  }

  closeReset(email: string): void {
    this.resets.delete(this.emails.keyOf(email));
  }

  private reset(): void {
    this.links = new Map([[EXAMPLE_PASSWORD_LINK_TOKEN, COLLEAGUE.id]]);
    this.resets = new Map();
  }
}
