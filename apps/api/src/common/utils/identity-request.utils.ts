import { Injectable } from '@nestjs/common';
import type { IncomingHttpHeaders } from 'node:http';
import type { IdentityRequest } from '../../tenancy/tenancy.interface';

// What the identity reads of a request to tell who sent it (D115, D175): its Authorization — a desktop
// sign-in's bearer — and its Cookie — a browser's sign-in —, read one way by the member guard, the
// super admin's guard and the routes that end or keep a sign-in.
@Injectable()
export class IdentityRequestUtils {
  of(headers: IncomingHttpHeaders): IdentityRequest {
    return { authorization: headers.authorization, cookie: headers.cookie };
  }
}
