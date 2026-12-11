import { Injectable } from '@nestjs/common';
import { normalizeIp } from '@nestjs/throttler';
import type { Request } from 'express';
import { ACCOUNT_KEY, UNKNOWN_CLIENT } from '../rate-limit.constants';
import type { FailureKind } from '../rate-limit.types';

// The client of a request as the rate limits count it — X-Forwarded-For's behind the proxy, which
// Express reads from a loopback peer only (edge.ts) —, normalized as the throttler normalizes it: an
// IPv4 mapped in IPv6 as the IPv4, an IPv6 by its /64, so that rotating within one network is one
// address.
@Injectable()
export class ClientAddressUtils {
  addressOf(request: Request): string {
    return normalizeIp(request.ip ?? request.socket.remoteAddress ?? UNKNOWN_CLIENT);
  }

  // The key of an address's failures with one kind of token.
  failureKeyOf(request: Request, kind: FailureKind): string {
    return this.failureKeyOfAddress(this.addressOf(request), kind);
  }

  failureKeyOfAddress(address: string, kind: FailureKind): string {
    return `${kind}:${address}`;
  }

  // The key of an account's failures — the email a sign-in named —, whatever the address (D115).
  failureKeyOfAccount(account: string, kind: FailureKind): string {
    return `${kind}:${ACCOUNT_KEY}:${account}`;
  }
}
