import { Injectable } from '@nestjs/common';
import type { ServiceIdentity, ServiceUnit } from '../service.interface';
import {
  COMMAND_ESCAPES,
  ENVIRONMENT_LINE,
  QUOTED_ESCAPES,
  UNESCAPES,
} from '../systemd/systemd.constants';

// systemd's unit of a service: its program started at login and restarted when it ends with an
// error — not when it ends with 0, which a Runner not paired does, and the API's service after a
// failed start —, its output in the journal.
@Injectable()
export class SystemdUnitUtils {
  render(unit: ServiceUnit, identity: ServiceIdentity): string {
    const command = unit.program.map((part) => this.quoted(part, COMMAND_ESCAPES)).join(' ');
    const environment = Object.entries(unit.environment).map(
      ([name, value]) => `Environment=${this.quoted(`${name}=${value}`, QUOTED_ESCAPES)}`,
    );
    return [
      '# Written by Tillerly Desktop, which writes it again: a change by hand is lost.',
      '[Unit]',
      `Description=${identity.description}`,
      '',
      '[Service]',
      `ExecStart=${command}`,
    ]
      .concat(environment, [
        'Restart=on-failure',
        'RestartSec=5',
        '',
        '[Install]',
        'WantedBy=default.target',
        '',
      ])
      .join('\n');
  }

  // The variables a unit written by render states.
  environmentOf(text: string): Record<string, string> {
    return Object.fromEntries(
      text
        .split('\n')
        .map((line) => ENVIRONMENT_LINE.exec(line))
        .flatMap((match) => (match ? [[match[1] ?? '', this.unquoted(match[2] ?? '')]] : [])),
    );
  }

  private quoted(value: string, escapes: Readonly<Record<string, string>>): string {
    return `"${value.replace(/[\\"\n%$]/g, (character) => escapes[character] ?? character)}"`;
  }

  private unquoted(value: string): string {
    return value.replace(/\\[\\"n]|%%/g, (escape) => UNESCAPES[escape] ?? escape);
  }
}
