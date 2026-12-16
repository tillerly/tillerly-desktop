import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import { CredentialExpiryUtils } from '../../credentials/utils/credential-expiry.utils';
import type {
  HarnessConfigurationRecord,
  HarnessHealth,
  HarnessRecord,
  ReadinessFacts,
} from '../harnesses.interface';
import type { HarnessAuthMode } from '@tillerly/runner/protocol/harnesses/harnesses.types';

// Whether a member's sessions can start on their harness, from what their person's Runner last reported
// of it (D179) and what the API holds itself: their API key and their default model.
// The first rule that does not hold is what the human must fix; not checked yet is no error, only
// unknown.
@Injectable()
export class HarnessReadinessUtils {
  // What the person's check must have found, by the member's login: the account's login ready,
  // or — with an API key, which the API judges — the CLI starting, its version known, whatever the
  // account's login says (one check serves every tenant of the person).
  private readonly checkHolds: Record<
    HarnessAuthMode,
    (configuration: HarnessConfigurationRecord) => boolean
  > = {
    account: (configuration) => configuration.status === 'ok',
    api_key: (configuration) => configuration.version !== null,
  };

  private readonly rules: readonly Rule<ReadinessFacts, HarnessHealth>[] = [
    {
      holds: ({ harness }) => harness.configuration.checkedAt !== null,
      refusal: () => ({
        status: 'unknown',
        message: 'Not checked yet: your machine checks it when it connects',
      }),
    },
    {
      holds: ({ harness }) => harness.configuration.resolvedBinaryPath !== null,
      refusal: ({ harness }) => this.error(this.binaryMissing(harness)),
    },
    {
      holds: ({ harness }) =>
        harness.configuration.authMode !== 'api_key' || harness.credential !== null,
      refusal: () => this.error('No API key: add one, or switch to the account login'),
    },
    {
      holds: ({ harness, now }) =>
        harness.configuration.authMode !== 'api_key' || this.apiKeyExpiredOn(harness, now) === null,
      refusal: ({ harness, now }) =>
        this.error(
          `The API key expired on ${this.apiKeyExpiredOn(harness, now) ?? ''}: renew it on the Harness page`,
        ),
    },
    {
      holds: ({ harness }) =>
        this.checkHolds[harness.configuration.authMode](harness.configuration),
      refusal: ({ harness }) => this.error(harness.configuration.statusMessage ?? ''),
    },
    {
      holds: ({ harness }) => harness.configuration.defaultModelKey !== null,
      refusal: () => this.error('No default model: choose one on the Harness page'),
    },
  ];

  constructor(private readonly expiry: CredentialExpiryUtils) {}

  // Ready says what the Runner found: the login the sessions use.
  healthOf(facts: ReadinessFacts): HarnessHealth {
    return (
      this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? {
        status: 'ok',
        message: facts.harness.configuration.statusMessage,
      }
    );
  }

  // The path is the one the member set, which their Runner looked at.
  binaryMissing(harness: HarnessRecord): string {
    const configured = harness.configuration.binaryPath;
    return configured
      ? `${harness.name} not found at ${configured}: fix the path, or clear it to detect it`
      : `${harness.name} not found: install the VS Code extension or the CLI, or set its path`;
  }

  private error(message: string): HarnessHealth {
    return { status: 'error', message };
  }

  private apiKeyExpiredOn(harness: HarnessRecord, now: Date): string | null {
    return (
      harness.credential && this.expiry.expiredOn({ expiresAt: harness.credential.expiresAt, now })
    );
  }
}
