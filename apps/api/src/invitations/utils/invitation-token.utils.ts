import { Injectable } from '@nestjs/common';
import { SecretTokenUtils } from '../../common/utils/secret-token.utils';
import type { IssuedToken } from '../invitations.interface';

// An invitation's token: a secret as a run's token (SecretTokenUtils). Accepting finds the invitation
// by its hash, in base64url; the token itself is stored sealed, so that its link can be copied again
// (D43).
@Injectable()
export class InvitationTokenUtils {
  constructor(private readonly secrets: SecretTokenUtils) {}

  issue(key: Buffer): IssuedToken {
    const token = this.secrets.newSecret();
    return { token, hash: this.hashOf(token, key) };
  }

  // Its hash, with the key of the hashes (TILLERLY_TOKEN_KEY, D95).
  hashOf(token: string, key: Buffer): string {
    return this.secrets.hashOf(token, key, 'base64url');
  }
}
