import { Injectable } from '@nestjs/common';
import type { LocalSecretFacts, LocalSecretRule } from '../local-api.interface';
import type { LocalSecretKind } from '../local-api.types';

// Where the main process reads the local secret, and keeps the desktop sign-in's key: the end-to-end
// tests' keychain (the file it names, TestKeychain) only when the environment names one and the
// application is not installed — Tillerly Desktop installed never honours it (app.isPackaged) —; else
// the system's keychain.
@Injectable()
export class LocalSecretChoiceUtils {
  private readonly rules: readonly LocalSecretRule[] = [
    { holds: (facts) => !facts.packaged && facts.testKeychain !== null, kind: 'test_file' },
  ];

  kindOf(facts: LocalSecretFacts): LocalSecretKind {
    return this.rules.find((rule) => rule.holds(facts))?.kind ?? 'system';
  }
}
