import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { BasicNeedsUsername, KeyPairNeedsBothKeys, TokenRequired } from '../credentials.errors';
import type {
  CredentialSecretFacts as SecretFacts,
  SealedSecret,
  SecretShape,
} from '../credentials.interface';
import type { AuthScheme } from '../../connectors/connectors.types';
import type { CredentialInputBody } from '../credentials.types';

// What each scheme needs from the form, in the order the dashboard reports it.
const RULES: readonly Rule<SecretFacts, DomainError>[] = [
  {
    holds: ({ scheme, input }) =>
      scheme !== 'key_pair' || Boolean(input.apiKey && input.applicationKey),
    refusal: () => new KeyPairNeedsBothKeys(),
  },
  {
    holds: ({ scheme, input }) => scheme === 'key_pair' || Boolean(input.token),
    refusal: () => new TokenRequired(),
  },
  {
    holds: ({ scheme, input }) => scheme !== 'basic' || Boolean(input.username),
    refusal: () => new BasicNeedsUsername(),
  },
];

// The secret each scheme stores, and the value whose last characters the dashboard shows.
const SECRETS: Record<AuthScheme, (input: CredentialInputBody) => SecretShape> = {
  basic: (input) => ({ secret: { token: input.token ?? '' }, shown: input.token ?? '' }),
  bearer: (input) => ({ secret: { token: input.token ?? '' }, shown: input.token ?? '' }),
  key_pair: (input) => ({
    secret: { apiKey: input.apiKey ?? '', applicationKey: input.applicationKey ?? '' },
    shown: input.apiKey ?? '',
  }),
};

// Only Basic auth keeps a username: the account email.
const USERNAMES: Record<AuthScheme, (input: CredentialInputBody) => string | null> = {
  basic: (input) => input.username ?? null,
  bearer: () => null,
  key_pair: () => null,
};

// `CredentialSecretUtils`: what each scheme requires of the form (`refusalOf`), the secret it
// stores and its hint (`seal`), and whether it keeps a username (`usernameOf`), from tables.
@Injectable()
export class CredentialSecretUtils {
  refusalOf(facts: SecretFacts): DomainError | null {
    return RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  seal({ scheme, input }: SecretFacts): SealedSecret {
    const { secret, shown } = SECRETS[scheme](input);
    return { secret, hint: this.hintOf(shown) };
  }

  usernameOf({ scheme, input }: SecretFacts): string | null {
    return USERNAMES[scheme](input);
  }

  private hintOf(value: string): string {
    return value.length <= 4 ? '••••' : `••••${value.slice(-4)}`;
  }
}
