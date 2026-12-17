import { Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import type { DomainError } from '../../common/domain-error';
import type {
  ConfirmationLine,
  ConfirmedLine,
  RunnerCredentials,
} from '../../protocol/control/control.types';
import type { MemberGrants } from '../../protocol/policies/policies.types';
import type { RunnerEdition } from '../../config/config.types';
import { COMMAND_CONFIRMED_HOW, MACHINE_KEY_BYTES } from '../confirmations.constants';
import { CommandSecretNotConfirmed, MachineKeyUnreadable } from '../confirmations.errors';
import type { ConfirmationsFile } from '../confirmations.types';

// The lines of a job's Policy against what this machine confirmed (D160): each compared by its exact
// words — a command, or a command secret's variable and command —, so that a line changed by the API is
// asked again; and the file they are kept in, under one pairing.
@Injectable()
export class ConfirmationLinesUtils {
  // What a job runs outside the sandbox: its commands, then its command secrets' commands.
  linesOf(grants: MemberGrants): ConfirmationLine[] {
    return grants.commands
      .map((command): ConfirmationLine => ({ variable: null, command }))
      .concat(grants.secrets.map(({ variable, command }) => ({ variable, command })));
  }

  // The lines of a job this machine has not confirmed.
  unconfirmedOf(grants: MemberGrants, confirmed: readonly ConfirmationLine[]): ConfirmationLine[] {
    const kept = new Set(confirmed.map((line) => this.keyOf(line)));
    return this.linesOf(grants).filter((line) => !kept.has(this.keyOf(line)));
  }

  // The job's grants with only the lines kept: what it runs outside the sandbox. Its destinations are
  // its proxy's, which no confirmation guards.
  keptOf(grants: MemberGrants, kept: readonly ConfirmationLine[]): MemberGrants {
    const keys = new Set(kept.map((line) => this.keyOf(line)));
    return {
      commands: grants.commands.filter((command) =>
        keys.has(this.keyOf({ variable: null, command })),
      ),
      destinations: grants.destinations,
      secrets: grants.secrets.filter((secret) => keys.has(this.keyOf(secret))),
    };
  }

  // The first command secret refused, which ends the run before its harness; null: none.
  secretRefusalOf(
    refused: readonly ConfirmationLine[],
    edition: RunnerEdition,
  ): DomainError | null {
    return (
      refused
        .flatMap(({ variable, command }) =>
          [variable]
            .filter((secret): secret is string => secret !== null)
            .map((secret) => new CommandSecretNotConfirmed(secret, command, edition)),
        )
        .at(0) ?? null
    );
  }

  // The line of the run's log of a command left in the sandbox: refused in the Runner app, or with no
  // Runner app to ask — then how to have it confirmed, by the Runner's edition.
  refusedNoticeOf(command: string, asked: boolean, edition: RunnerEdition): string {
    const how = asked
      ? 'refused in Tillerly Desktop'
      : `Tillerly Desktop not there to ask: ${COMMAND_CONFIRMED_HOW[edition](command)}`;
    return `${command} stays in the sandbox: not confirmed on this machine (${how})`;
  }

  // A line as a terminal says it: the command, and the variable a command secret's fills.
  saidOf({ variable, command }: ConfirmationLine): string {
    return [command]
      .concat(
        [variable]
          .filter((secret): secret is string => secret !== null)
          .map((secret) => `fills $${secret}`),
      )
      .join(' ');
  }

  // The pairing a file of confirmations belongs to: an HMAC of the credentials with the machine key
  // (D176), never the token — the control plane knows the URL and the token, never the key, so
  // it cannot write a file this machine reads as confirmed. A pairing of before the key (a SHA-256 of
  // the credentials) is another pairing: its lines are asked again, once.
  pairingOf(credentials: RunnerCredentials, machineKey: Buffer): string {
    return createHmac('sha256', machineKey)
      .update(`${credentials.url}\n${credentials.token}`)
      .digest('hex');
  }

  // The refusal of a machine key that is not one; null: it is.
  keyRefusalOf(key: Buffer, path: string): DomainError | null {
    return key.length === MACHINE_KEY_BYTES ? null : new MachineKeyUnreadable(path);
  }

  // The lines a file keeps for this pairing: none from another pairing, or with no file.
  confirmedIn(file: ConfirmationsFile | null, pairing: string | null): ConfirmedLine[] {
    return [file]
      .filter((kept): kept is ConfirmationsFile => kept !== null && kept.pairing === pairing)
      .flatMap((kept) => kept.confirmed);
  }

  // The file with the lines confirmed now added, each once: `ids` names each new line.
  withConfirmed(
    confirmed: readonly ConfirmedLine[],
    pairing: string,
    lines: readonly ConfirmationLine[],
    at: Date,
    ids: () => string,
  ): ConfirmationsFile {
    const kept = new Set(confirmed.map((line) => this.keyOf(line)));
    const added = lines
      .filter((line, index) => lines.findIndex((other) => this.same(other, line)) === index)
      .filter((line) => !kept.has(this.keyOf(line)))
      .map((line): ConfirmedLine => ({
        id: ids(),
        variable: line.variable,
        command: line.command,
        confirmedAt: at.toISOString(),
      }));
    return { pairing, confirmed: confirmed.concat(added) };
  }

  // The file with one line removed.
  without(confirmed: readonly ConfirmedLine[], pairing: string, id: string): ConfirmationsFile {
    return { pairing, confirmed: confirmed.filter((line) => line.id !== id) };
  }

  private same(one: ConfirmationLine, other: ConfirmationLine): boolean {
    return this.keyOf(one) === this.keyOf(other);
  }

  private keyOf({ variable, command }: ConfirmationLine): string {
    return JSON.stringify([variable, command]);
  }
}
