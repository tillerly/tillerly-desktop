#!/usr/bin/env node
// The entry of the Runner process, the package's `tillerly-runner` bin, bundled: its first
// argument runs a command — `policy confirm`, `config`, `--version` —, else the Runner itself
// starts with its options (`--url`, `--name`, `--no-browser`, `--service`).
//
// Its console is coloured on a terminal only, its shutdown hooks stop the sessions it runs, and a
// refused start ends it. The Runner's modules are wired by RunnerModule; what each command does is
// said where it is read, below.
import 'reflect-metadata';
import { type INestApplicationContext, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { hostname } from 'node:os';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { RunnerExitService } from '../common/runner-exit.service';
import { ErrorUtils } from '../common/utils/error.utils';
import { loadRunnerConfig, packageVersionOf } from '../config/runner-config';
import type { RunnerConfig, RunnerStartOptions } from '../config/config.interface';
import { POLICY_COMMAND } from '../confirmations/confirmations.constants';
import type { PolicyArguments } from '../confirmations/confirmations.types';
import { policyArgumentsSchema } from '../confirmations/confirmations.validators';
import { PolicyCommandsModule } from '../confirmations/policy-commands.module';
import { PolicyCommandsService } from '../confirmations/policy-commands.service';
import { ConfigCommandsModule } from '../machine-settings/config-commands.module';
import { ConfigCommandsService } from '../machine-settings/config-commands.service';
import { CONFIG_COMMAND } from '../protocol/machine-settings/machine-settings.constants';
import type { ConfigArguments } from '../machine-settings/machine-settings.types';
import { configArgumentsSchema } from '../machine-settings/machine-settings.validators';
import { RUNNER_USAGE, VERSION_COMMAND } from './runner.constants';
import { RunnerConsoleLogger } from './runner-console.logger';
import { RunnerModule } from './runner.module';
import type { RunnerCommand } from './runner.types';
import { runnerArgumentsSchema } from './runner.validators';

// The Runner process, the package's `tillerly-runner` (D76), which Tillerly Desktop runs (D171): npm run dev and npm start run it beside the API, so that a restart of the API
// leaves the sessions running, and npm run runner runs one alone (a second one needs its own
// TILLERLY_DATA_DIR). It opens no database, and listens only on 127.0.0.1, for its own sessions: the MCP
// server of its tools (D86, TicketToolsServer). It connects to the control plane its pairing names,
// with the token it was given (<dataDir>/runner/credentials.json), and refuses to start with a --url
// naming another (RunnerPairingService). Not paired, it asks the control plane it was started with —
// --url, else this installation's API —, prints the code its member approves on Settings › This machine
// (D75), and opens the browser on its link (D77) unless --no-browser. It is not watched: a change to
// its code needs it started again. Started by its service of the user (--service), which Tillerly
// Desktop writes and starts (D200), it never asks to be paired: with no credentials it ends with 0,
// which the service does not start again. `tillerly-runner --version` prints its package's version
// and ends, nothing of it started — the pipeline that publishes it starts its bundle so (D117).
// Its lines, coloured on a terminal only: under its service they go to a log file, which
// escape codes would clutter.
const consoleLogger = (): RunnerConsoleLogger =>
  new RunnerConsoleLogger({ colors: process.stdout.isTTY === true });

const optionsOf = (args: string[], config: RunnerConfig): RunnerStartOptions => {
  const { values } = parseArgs({
    args,
    options: {
      url: { type: 'string' },
      name: { type: 'string' },
      'no-browser': { type: 'boolean' },
      service: { type: 'boolean' },
    },
  });
  const { url, name, 'no-browser': noBrowser, service } = runnerArgumentsSchema.parse(values);
  return {
    url: url ?? config.localApiUrl,
    urlGiven: url !== undefined,
    name: name ?? hostname(),
    browser: noBrowser !== true,
    mode: service === true ? 'service' : 'terminal',
  };
};

// The application closed as Ctrl+C closes it — its sessions stopped —, then the process ends with 0.
const exitAsked = async (app: INestApplicationContext, reason: string): Promise<void> => {
  new Logger('Runner').warn(reason);
  await app.close();
  process.exit(0);
};

const start = async (options: RunnerStartOptions, config: RunnerConfig): Promise<void> => {
  const app = await NestFactory.createApplicationContext(RunnerModule.startedWith(options), {
    logger: consoleLogger(),
  });
  // Ctrl+C stops the harnesses it runs, and what they started (LocalRunner).
  app.enableShutdownHooks();
  void app
    .get(RunnerExitService)
    .asked.then((reason) => exitAsked(app, reason))
    .catch(fail);
  new Logger('Runner').log(`Runner started · data in ${config.dataDir}`);
};

// tillerly-runner policy confirm [--secret NAME] '<command>': a line of its member's Policy confirmed on
// this machine (D160), printed; nothing of the Runner starts.
const policyArgumentsOf = (args: string[]): PolicyArguments => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { secret: { type: 'string' } },
  });
  return policyArgumentsSchema.parse({ positionals, secret: values.secret ?? null });
};

const runPolicy = async (args: PolicyArguments): Promise<void> => {
  const app = await NestFactory.createApplicationContext(PolicyCommandsModule, {
    logger: consoleLogger(),
  });
  const lines = await app.get(PolicyCommandsService).run(args);
  process.stdout.write(`${lines.join('\n')}\n`);
  await app.close();
};

// What stops it before it runs: arguments it cannot read (with the usage), or a refusal of its start
// (a --url other than its pairing's). Its server may be listening already: the process ends here.
// An argument zod refused reads as its rule (--url must be https…), not as zod's issues in JSON.
const reasonOf = (error: unknown): string =>
  error instanceof z.ZodError ? z.prettifyError(error) : new ErrorUtils().messageOf(error);

const fail = (error: unknown, usage = ''): void => {
  new Logger('Runner').error(`${reasonOf(error)}${usage}`);
  process.exit(1);
};

const runRunner = (args: string[]): void => {
  const config = loadRunnerConfig();
  const options = optionsOf(args, config);
  start(options, config).catch(fail);
};

const runPolicyCommand = (args: string[]): void => {
  runPolicy(policyArgumentsOf(args)).catch(fail);
};

// tillerly-runner config show | <harness>-path <path> | <harness>-path --unset | cache|no-read|variable
// add|remove <value>, with --json for Tillerly Desktop (D206): the machine's settings written by the
// Runner (D176), printed; nothing of the Runner starts.
const configArgumentsOf = (args: string[]): ConfigArguments => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { unset: { type: 'boolean' }, json: { type: 'boolean' } },
  });
  return configArgumentsSchema.parse({ positionals, unset: values.unset, json: values.json });
};

const runConfig = async (args: ConfigArguments): Promise<void> => {
  const app = await NestFactory.createApplicationContext(ConfigCommandsModule, {
    logger: consoleLogger(),
  });
  const lines = await app.get(ConfigCommandsService).run(args);
  process.stdout.write(`${lines.join('\n')}\n`);
  await app.close();
};

const runConfigCommand = (args: string[]): void => {
  runConfig(configArgumentsOf(args)).catch(fail);
};

const printVersion = (): void => {
  process.stdout.write(`${packageVersionOf(__dirname)}\n`);
};

// What its first argument runs: its Policy's confirmations, its machine's settings, its version, or
// else the Runner.
const COMMANDS: ReadonlyMap<string, RunnerCommand> = new Map([
  [POLICY_COMMAND, runPolicyCommand],
  [CONFIG_COMMAND, runConfigCommand],
  [VERSION_COMMAND, printVersion],
]);

const args = process.argv.slice(2);
const run = COMMANDS.get(args[0] ?? '') ?? runRunner;
try {
  run(args);
} catch (error) {
  fail(error, `. ${RUNNER_USAGE}`);
}
