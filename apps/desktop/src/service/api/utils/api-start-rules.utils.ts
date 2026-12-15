import { Injectable } from '@nestjs/common';
import { stripVTControlCharacters } from 'node:util';
import type { DomainError } from '../../../common/domain-error';
import { ErrorUtils } from '../../../common/utils/error.utils';
import {
  API_START_MOVES,
  FAILURE_KINDS,
  FAILURE_LINE_NAMES,
  FAILURE_LINE_STARTS,
  FIRST_LINE_MAX,
  START_SAID,
} from '../api-service.constants';
import { ApiStartFailed } from '../api-service.errors';
import type {
  ApiStartFacts,
  ApiStartRefusal,
  ApiStartRule,
  CheckedFacts,
  MigrationsCheck,
} from '../api-service.interface';
import type { ApiStartState, StartFailure } from '../api-service.types';

// The decisions of the API's start (D184), each a table whose first row
// that holds is the next state: none of them is an if of the supervisor's.
@Injectable()
export class ApiStartRulesUtils {
  // After preparing: no cluster, it is made; a first migration that failed on a cluster never
  // migrated — no copy was taken, none is needed: it holds no data — it is made again; else the
  // migrations are checked.
  private readonly afterPreparingRules: readonly ApiStartRule<ApiStartFacts>[] = [
    { holds: (facts) => !facts.clusterExists, next: 'initializing' },
    {
      holds: (facts) =>
        facts.failure?.kind === 'migration' &&
        facts.failure.backup === null &&
        facts.applied === null,
      next: 'initializing',
    },
    { holds: () => true, next: 'checking' },
  ];

  // After checking (a newer database refused first): a migration that failed after a copy was taken,
  // the copy put back before it is tried again; migrations to apply to a cluster migrated
  // before, a copy taken once; else PostgreSQL started.
  private readonly afterCheckingRules: readonly ApiStartRule<CheckedFacts>[] = [
    {
      holds: ({ facts }) => facts.failure?.kind === 'migration' && facts.failure.backup !== null,
      next: 'restoring',
    },
    {
      holds: ({ facts, check }) => check.pending.length > 0 && facts.applied !== null,
      next: 'backing_up',
    },
    { holds: () => true, next: 'postgres_starting' },
  ];

  // Once PostgreSQL takes connections: the migrations to apply, else the API.
  private readonly afterPostgresRules: readonly ApiStartRule<MigrationsCheck>[] = [
    { holds: (check) => check.pending.length > 0, next: 'migrating' },
    { holds: () => true, next: 'api_starting' },
  ];

  // An older application never runs on a newer database: no downgrade.
  private readonly checkRefusals: readonly ApiStartRefusal<MigrationsCheck>[] = [
    {
      holds: (check) => check.unknown.length === 0,
      refusal: () => new ApiStartFailed('migration', START_SAID.newerDatabase),
    },
  ];

  constructor(private readonly errors: ErrorUtils) {}

  // A move the state machine does not have is a fault of the code: it fails the start.
  assertMove(from: ApiStartState, to: ApiStartState): void {
    const allowed = API_START_MOVES[from].includes(to);
    if (!allowed) {
      throw new Error(`The API's start cannot go from ${from} to ${to}`);
    }
  }

  afterPreparing(facts: ApiStartFacts): ApiStartState {
    return this.first(this.afterPreparingRules, facts);
  }

  afterChecking(checked: CheckedFacts): ApiStartState {
    return this.first(this.afterCheckingRules, checked);
  }

  afterPostgres(check: MigrationsCheck): ApiStartState {
    return this.first(this.afterPostgresRules, check);
  }

  refusalOfCheck(check: MigrationsCheck): DomainError | null {
    return this.checkRefusals.find((rule) => !rule.holds(check))?.refusal(check) ?? null;
  }

  // The migrations of the bundle against those applied: a cluster never migrated has applied none.
  checkOf(bundled: string[], applied: readonly string[]): MigrationsCheck {
    return {
      bundled,
      pending: bundled.filter((name) => !applied.includes(name)),
      unknown: applied.filter((name) => !bundled.includes(name)),
    };
  }

  // What start-failure.json says of a start that failed in a state: what failed said so itself,
  // else the state's kind and the error's message — its first line only.
  failureOf(state: ApiStartState, error: unknown, backup: string | null): StartFailure {
    const said = error instanceof ApiStartFailed;
    return {
      kind: said ? error.failed : FAILURE_KINDS[state],
      firstLine: this.firstLineOf(said ? error.firstLine : this.errors.messageOf(error)),
      backup,
    };
  }

  // The first line that says something, cut to a line's length: one that starts as an error does
  // ("Error: …", "FATAL: …" — never a line of code a stack quotes), else one that names one, else
  // the first one written. A terminal's controls are taken out first: the API's logger colours its
  // lines, and the window shows the line as text.
  firstLineOf(text: string): string {
    const lines = stripVTControlCharacters(text)
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '');
    const found =
      lines.find((line) => FAILURE_LINE_STARTS.test(line)) ??
      lines.find((line) => FAILURE_LINE_NAMES.test(line)) ??
      lines.at(0) ??
      '';
    return found.slice(0, FIRST_LINE_MAX);
  }

  private first<T>(rules: readonly ApiStartRule<T>[], facts: T): ApiStartState {
    return rules.find((rule) => rule.holds(facts))?.next ?? 'failed';
  }
}
