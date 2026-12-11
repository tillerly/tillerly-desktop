import type { EmailUtils } from '../common/utils/email.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { PendingRegistration } from './registrations.interface';

// The registrations asked and not yet verified, by their email, its case aside: no tenant's,
// forgotten by a reset of the world.
export class RegistrationsStore {
  private pending = new Map<string, PendingRegistration>();

  constructor(
    world: AcmeWorld,
    private readonly emails: EmailUtils,
  ) {
    world.onReset(() => {
      this.pending = new Map();
    });
  }

  ask(registration: PendingRegistration): void {
    this.pending.set(this.emails.keyOf(registration.email), registration);
  }

  pendingOf(email: string): PendingRegistration | undefined {
    return this.pending.get(this.emails.keyOf(email));
  }

  // A registration verified: its code opens nothing again.
  close(email: string): void {
    this.pending.delete(this.emails.keyOf(email));
  }
}
