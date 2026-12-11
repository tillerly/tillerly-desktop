import { Injectable } from '@nestjs/common';
import { BEARER_HEADER, BEARER_SCHEME } from '../common.constants';

// The token an Authorization header carries, read and written one way by the API and the Runner:
// `Bearer <token>`, the scheme in any case, one word of token. A header of no scheme carries none.
@Injectable()
export class BearerUtils {
  tokenOf(authorization: string | undefined): string | null {
    return BEARER_HEADER.exec(authorization ?? '')?.[1] ?? null;
  }

  headerOf(token: string): string {
    return `${BEARER_SCHEME} ${token}`;
  }
}
