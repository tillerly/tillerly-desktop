import { Injectable } from '@nestjs/common';
import { SignInsService } from '../sign-ins/sign-ins.service';
import { Identity } from './identity.port';
import type { IdentityRequest, SignedInUser } from './tenancy.interface';

// The identity port's adapter (D115, D175): a request is signed in as the user of the sign-in its cookie
// carries — a browser's — or its bearer — Tillerly Desktop's, one or the other —, in development as
// online. Which member they are is the members' to say.
@Injectable()
export class PasswordIdentity extends Identity {
  constructor(private readonly signIns: SignInsService) {
    super();
  }

  async currentUser(request: IdentityRequest): Promise<SignedInUser> {
    return this.signIns.userOf(request);
  }
}
