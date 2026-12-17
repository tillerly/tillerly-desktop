import { CHECKOUT_RUNNER_COMMAND } from '../config/config.constants';
import type { RunnerEdition } from '../config/config.types';

// The command a machine with no Runner app confirms a line with (D160): its first argument, and the
// whole as a checkout runs it — an installed Runner is on no PATH, and has Tillerly Desktop to ask.
export const POLICY_COMMAND = 'policy';
export const POLICY_CONFIRM_COMMAND = `${CHECKOUT_RUNNER_COMMAND} policy confirm`;

// The machine key's length, in bytes (D176): a secret of the machine's in a confirmation's
// pairing, which the control plane never knows.
export const MACHINE_KEY_BYTES = 32;

// What a person does about a command no Runner app was there to ask for, by the Runner's edition.
export const COMMAND_CONFIRMED_HOW: Readonly<Record<RunnerEdition, (command: string) => string>> = {
  application: () => 'open it, then start the session again',
  development: (command) => `confirm it with ${POLICY_CONFIRM_COMMAND} '${command}'`,
};

// The same of a command secret's command, refused or with nobody to ask: its session did not start.
export const SECRET_CONFIRMED_HOW: Readonly<
  Record<RunnerEdition, (variable: string, command: string) => string>
> = {
  application: () => 'open Tillerly Desktop and start the session again, and it asks you',
  development: (variable, command) =>
    `confirm it in Tillerly Desktop, or with ${POLICY_CONFIRM_COMMAND} --secret ${variable} '${command}', then start the session again`,
};
