import type { RowsUtils } from '../common/utils/rows.utils';
import type {
  CredentialInputBody,
  CredentialSummary,
  CredentialUpdateBody,
} from '@tillerly/contracts/credentials/credentials.types';
import type { AcmeWorld } from '../world/acme-world';
import { HINT_LENGTH, HINT_MASK } from './credentials.constants';
import type { ExampleCredential } from './credentials.interface';

// What the dashboard sees of a credential (D95): its label, its user, the last four characters of its
// secret — never the secret —, its expiry and its health. Shared by the connectors and the harnesses.
export class CredentialsBuilders {
  constructor(
    private readonly world: AcmeWorld,
    private readonly rows: RowsUtils,
  ) {}

  example(credential: ExampleCredential): CredentialSummary {
    return {
      id: credential.id,
      label: credential.label,
      username: credential.username,
      hint: credential.hint,
      expiresAt: null,
      expiry: { state: 'none', daysLeft: null },
      status: 'ok',
      statusMessage: null,
      validatedAt: this.world.isoAgo(0),
      updatedAt: this.world.isoAgo(0),
    };
  }

  // A credential saved from its form: the secret read for its hint and then forgotten.
  saved(id: string, body: CredentialInputBody): CredentialSummary {
    const secret = body.token ?? body.apiKey ?? '';
    return {
      id,
      label: body.label,
      username: body.username ?? null,
      hint: this.hintOf(secret),
      expiresAt: body.expiresAt ?? null,
      expiry: this.expiryOf(body.expiresAt ?? null),
      status: 'unknown',
      statusMessage: null,
      validatedAt: null,
      updatedAt: this.world.now(),
    };
  }

  // Its label, its user or its expiry changed; each left out kept.
  updated(credential: CredentialSummary, body: CredentialUpdateBody): CredentialSummary {
    const expiresAt = this.rows.patched(body.expiresAt, credential.expiresAt);
    return {
      id: credential.id,
      label: body.label ?? credential.label,
      username: body.username ?? credential.username,
      hint: credential.hint,
      expiresAt,
      expiry: this.expiryOf(expiresAt),
      status: credential.status,
      statusMessage: credential.statusMessage,
      validatedAt: credential.validatedAt,
      updatedAt: this.world.now(),
    };
  }

  // Checked now: the fake reaches no vendor, and every credential it holds answers.
  checked(credential: CredentialSummary): CredentialSummary {
    return {
      id: credential.id,
      label: credential.label,
      username: credential.username,
      hint: credential.hint,
      expiresAt: credential.expiresAt,
      expiry: credential.expiry,
      status: 'ok',
      statusMessage: null,
      validatedAt: this.world.now(),
      updatedAt: credential.updatedAt,
    };
  }

  // The hint of a secret, as the API's: the mask alone for a secret as short as a hint, else the mask
  // and its last four characters — never the whole secret.
  private hintOf(secret: string): string {
    return secret.length <= HINT_LENGTH ? HINT_MASK : `${HINT_MASK}${secret.slice(-HINT_LENGTH)}`;
  }

  // No date, no expiry; a date, still to come — the fake counts no days (schema rules only).
  private expiryOf(expiresAt: string | null): CredentialSummary['expiry'] {
    return { state: expiresAt === null ? 'none' : 'ok', daysLeft: null };
  }
}
