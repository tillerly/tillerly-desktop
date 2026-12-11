import { Injectable } from '@nestjs/common';
import type { KeychainChoiceRule, KeychainFacts } from '../config.interface';
import type { KeychainKind } from '../config.types';

// Which keychain the API reads its secrets from: the end-to-end tests'
// file only when the environment names one and the process is not run by Electron's binary — the
// installed API always is, so it never honours it —; else the system's. The first row that holds.
@Injectable()
export class KeychainChoiceUtils {
  private readonly rules: readonly KeychainChoiceRule[] = [
    {
      holds: (facts) => facts.testKeychain !== null && facts.electron === null,
      kind: 'test_file',
    },
  ];

  kindOf(facts: KeychainFacts): KeychainKind {
    return this.rules.find((rule) => rule.holds(facts))?.kind ?? 'system';
  }
}
