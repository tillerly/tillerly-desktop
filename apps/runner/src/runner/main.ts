#!/usr/bin/env node
// The entry of the Runner process, the package's `tillerly-runner` bin, bundled: its first
// argument runs a command — `service`, `api`, `app`, `policy confirm`, `config`, `--version` —,
// else the Runner itself starts with its options (`--url`, `--name`, `--no-browser`, `--service`).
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
import { AppCommandsModule } from '../runner-app/commands/app-commands.module';
import { AppCommandsService } from '../runner-app/commands/app-commands.service';
import { APP_COMMAND } from '../runner-app/runner-app.constants';
import type { AppArguments } from '../runner-app/runner-app.types';
import { appArgumentsSchema } from '../runner-app/runner-app.validators';
import type { RunnerConfig, RunnerStartOptions } from '../config/config.interface';
import { POLICY_COMMAND } from '../confirmations/confirmations.constants';
import type { PolicyArguments } from '../confirmations/confirmations.types';
import { policyArgumentsSchema } from '../confirmations/confirmations.validators';
import { PolicyCommandsModule } from '../confirmations/policy-commands.module';
import { PolicyCommandsService } from '../confirmations/policy-commands.service';
import { ConfigCommandsModule } from '../machine-settings/config-commands.module';
import { ConfigCommandsService } from '../machine-settings/config-commands.service';
import { CONFIG_COMMAND } from '../machine-settings/machine-settings.constants';
import type { ConfigArguments } from '../machine-settings/machine-settings.types';
import { configArgumentsSchema } from '../machine-settings/machine-settings.validators';
import { ApiCommandsModule } from '../service/api/api-commands.module';
import { ApiCommandsService } from '../service/api/api-commands.service';
import { API_SERVICE_EXIT_CODES } from '../service/api/api-service.constants';
import type { ApiArgumentValues } from '../service/api/api-service.interface';
import type { ApiArguments } from '../service/api/api-service.types';
import {
  apiArgumentsSchema,
  apiServiceArgumentsSchema,
} from '../service/api/api-service.validators';
import { ApiSupervisorModule } from '../service/api/api-supervisor.module';
import { ApiSupervisorService } from '../service/api/api-supervisor.service';
import { API_COMMAND, SERVICE_FLAG } from '../service/service.constants';
import { ServiceCommandsService } from '../service/service-commands.service';
import { ServiceModule } from '../service/service.module';
import type { ServiceArguments } from '../service/service.types';
import { serviceArgumentsSchema } from '../service/service.validators';
import { RUNNER_USAGE, SERVICE_COMMAND, VERSION_COMMAND } from './runner.constants';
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
// --url, else this installation's API —, prints the code its member approves on Settings › Runner
// (D75), and opens the browser on its link (D77) unless --no-browser. It is not watched: a change to
// its code needs it started again. Started by its service of the user (--service), it never asks
// to be paired: with no credentials it ends with 0, which the service does not start again. And
// `tillerly-runner service install | uninstall | status | start | stop | restart | env` drives that
// service (ServiceModule); `tillerly-runner app` starts the Runner app (D157, AppCommandsModule);
// `tillerly-runner --version` prints its package's version and ends, nothing of it started — the
// pipeline that publishes it starts its bundle so (D117).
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

// tillerly-runner app [--url <control plane>] [--login] | app uninstall (D157): the Runner app started
// on its own, or removed from login; nothing of the Runner starts.
const appArgumentsOf = (args: string[]): AppArguments => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { url: { type: 'string' }, login: { type: 'boolean' } },
  });
  return appArgumentsSchema.parse({ positionals, url: values.url, login: values.login });
};

const runApp = async (args: AppArguments): Promise<void> => {
  const app = await NestFactory.createApplicationContext(AppCommandsModule, {
    logger: consoleLogger(),
  });
  const lines = await app.get(AppCommandsService).run(args);
  process.stdout.write(`${lines.join('\n')}\n`);
  await app.close();
};

// tillerly-runner service install [--env NAME]… | uninstall | status [--json] | start | stop | restart
// | env [--set NAME]… [--unset NAME]…: what it did, or what the service is, printed; nothing of the
// Runner starts.
const serviceArgumentsOf = (args: string[]): ServiceArguments => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      env: { type: 'string', multiple: true },
      set: { type: 'string', multiple: true },
      unset: { type: 'string', multiple: true },
      json: { type: 'boolean' },
    },
  });
  return serviceArgumentsSchema.parse({
    positionals,
    env: values.env,
    set: values.set,
    unset: values.unset,
    json: values.json,
  });
};

const runService = async ({
  positionals: [, command],
  env,
  set,
  unset,
  json,
}: ServiceArguments): Promise<void> => {
  const app = await NestFactory.createApplicationContext(ServiceModule, {
    logger: consoleLogger(),
  });
  const lines = await app.get(ServiceCommandsService).run({ command, env, set, unset, json });
  process.stdout.write(`${lines.join('\n')}\n`);
  await app.close();
};

// tillerly-runner api install | uninstall | status [--json] | start | stop | restart: the
// application's API's service, driven as the Runner's is; nothing of the Runner starts.
const runApi = async (args: ApiArguments): Promise<void> => {
  const app = await NestFactory.createApplicationContext(ApiCommandsModule, {
    logger: consoleLogger(),
  });
  const lines = await app.get(ApiCommandsService).run(args);
  process.stdout.write(`${lines.join('\n')}\n`);
  await app.close();
};

// tillerly-runner api --service: what the API's service runs (D184), the parent of PostgreSQL and the
// API until its service stops it; its end the process's code (API_SERVICE_EXIT_CODES).
const superviseApi = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(ApiSupervisorModule, {
    logger: consoleLogger(),
  });
  app.enableShutdownHooks();
  const end = await app.get(ApiSupervisorService).runService();
  await app.close();
  process.exit(API_SERVICE_EXIT_CODES[end]);
};

const API_MODES: Readonly<Record<`${boolean}`, (args: string[]) => Promise<void>>> = {
  true: (args) => {
    apiServiceArgumentsSchema.parse(apiValuesOf(args));
    return superviseApi();
  },
  false: (args) => runApi(apiArgumentsSchema.parse(apiValuesOf(args))),
};

const apiValuesOf = (args: string[]): ApiArgumentValues => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { json: { type: 'boolean' }, service: { type: 'boolean' } },
  });
  return { positionals, json: values.json, service: values.service };
};

const runApiCommand = (args: string[]): void => {
  API_MODES[`${args.includes(SERVICE_FLAG)}`](args).catch(fail);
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

const runServiceCommand = (args: string[]): void => {
  runService(serviceArgumentsOf(args)).catch(fail);
};

const runAppCommand = (args: string[]): void => {
  runApp(appArgumentsOf(args)).catch(fail);
};

const runPolicyCommand = (args: string[]): void => {
  runPolicy(policyArgumentsOf(args)).catch(fail);
};

// tillerly-runner config show | <harness>-path <path> | <harness>-path --unset | cache|no-read|variable
// add|remove <value>: the machine's settings written by the Runner (D176), printed; nothing of the
// Runner starts.
const configArgumentsOf = (args: string[]): ConfigArguments => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { unset: { type: 'boolean' } },
  });
  return configArgumentsSchema.parse({ positionals, unset: values.unset });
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

// What its first argument runs: a command of its service, its app, its Policy's confirmations, its
// machine's settings, its version, or else the Runner.
const COMMANDS: ReadonlyMap<string, RunnerCommand> = new Map([
  [SERVICE_COMMAND, runServiceCommand],
  [API_COMMAND, runApiCommand],
  [APP_COMMAND, runAppCommand],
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
