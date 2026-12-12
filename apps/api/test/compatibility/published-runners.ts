import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { OLDEST_RUNNER_PROTOCOL } from '../../src/runners/runners.constants';

// Where the protocol of each published Runner is taken out of git: in the API's folder, so that it
// imports the repository's zod as the Runner did, and outside `test/`, which the typecheck reads.
// Ignored by git and by Prettier.
const PUBLISHED_FOLDER = join(__dirname, '..', '..', '.published-runners');
// The tags' paths are the repository's, wherever the tests run from.
const REPOSITORY = join(__dirname, '..', '..', '..', '..');
const PROTOCOL_PATH = 'apps/runner/src/protocol';
const VERSION_FILE = `${PROTOCOL_PATH}/runs/remote-runner/remote-runner.constants.ts`;
const VALIDATORS_FILE = `${PROTOCOL_PATH}/runs/remote-runner/remote-runner.validators.ts`;
const PROTOCOL_VERSION = /export const RUNNER_PROTOCOL_VERSION = (\d+);/;

// The Runners published by a tag `desktop-v*` of this clone, for the compatibility spec (D137): the
// ones the API still accepts, and the protocol of each taken out of its tag, its validators read.
//
// A Runner published by a tag `desktop-v*` — Tillerly Desktop carries it (D181) —, and the version
// of the channel it speaks: 0 for one older than the versioned wire (D117), which names none.
export interface PublishedRunner {
  tag: string;
  protocolVersion: number;
}

// What the API writes that a published Runner reads, as its protocol states it: the job and the events
// of its stream (D137).
export interface PublishedValidators {
  runJobSchema: z.ZodType;
  runnerCancelEventSchema: z.ZodType;
  runnerAskEventSchema: z.ZodType;
  runnerRemoveWorktreeEventSchema: z.ZodType;
}

const publishedValidatorsSchema = z.object({
  runJobSchema: z.instanceof(z.ZodType),
  runnerCancelEventSchema: z.instanceof(z.ZodType),
  runnerAskEventSchema: z.instanceof(z.ZodType),
  runnerRemoveWorktreeEventSchema: z.instanceof(z.ZodType),
});

const git = (args: string[]): Buffer =>
  execFileSync('git', args, { cwd: REPOSITORY, stdio: ['ignore', 'pipe', 'ignore'] });

const versionOf = (tag: string): number =>
  Number(PROTOCOL_VERSION.exec(git(['show', `${tag}:${VERSION_FILE}`]).toString())?.[1] ?? 0);

// Every published Runner the API still accepts: the tags of this clone, none where git has
// none — a pipeline that fetched no tag checks nothing, and says so by its count.
export const acceptedPublishedRunners = (): PublishedRunner[] =>
  git(['tag', '--list', 'desktop-v*'])
    .toString()
    .split('\n')
    .filter((tag) => tag.length > 0)
    .map((tag) => ({ tag, protocolVersion: versionOf(tag) }))
    .filter(({ protocolVersion }) => protocolVersion >= OLDEST_RUNNER_PROTOCOL);

// The protocol of a published Runner, taken out of its tag whole — it imports only zod and itself
// (npm run boundaries) — and its validators read.
export const validatorsOf = async ({ tag }: PublishedRunner): Promise<PublishedValidators> => {
  const folder = join(PUBLISHED_FOLDER, tag);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  execFileSync('tar', ['-x', '-C', folder], { input: git(['archive', tag, PROTOCOL_PATH]) });
  const loaded: unknown = await import(pathToFileURL(join(folder, VALIDATORS_FILE)).href);
  return publishedValidatorsSchema.parse(loaded);
};
