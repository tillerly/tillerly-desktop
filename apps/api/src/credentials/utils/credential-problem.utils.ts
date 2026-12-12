import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { CredentialProblemFacts, CredentialProblemInput } from '../credentials.interface';
import { CredentialExpiryUtils } from './credential-expiry.utils';

// What keeps a stored credential from being used, in the order it is told: the first rule that does
// not hold is the problem the dashboard and the blocked runs show.
const RULES: readonly Rule<CredentialProblemFacts, string>[] = [
  {
    holds: ({ credential }) => credential !== null,
    refusal: ({ connectorName }) =>
      `${connectorName} has no credential: add one on the Connectors page`,
  },
  {
    holds: ({ expiredOn }) => expiredOn === null,
    refusal: ({ connectorName, expiredOn }) =>
      `The ${connectorName} credential expired on ${expiredOn ?? ''}: renew it on the Connectors page`,
  },
  {
    holds: ({ credential, includeRefusal }) => !includeRefusal || credential?.status !== 'error',
    refusal: ({ connectorName, credential }) =>
      `${credential?.statusMessage ?? `The ${connectorName} credential was refused`}. Renew it on the Connectors page`,
  },
];

// `CredentialProblemUtils`: what keeps a stored credential from being used — none, expired,
// refused by its service — in the words the dashboard and the blocked runs show.
@Injectable()
export class CredentialProblemUtils {
  constructor(private readonly expiry: CredentialExpiryUtils) {}

  problemOf({
    connectorName,
    credential,
    includeRefusal,
    now,
  }: CredentialProblemInput): string | null {
    const facts: CredentialProblemFacts = {
      connectorName,
      credential,
      includeRefusal,
      expiredOn: credential && this.expiry.expiredOn({ expiresAt: credential.expiresAt, now }),
    };
    return RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
