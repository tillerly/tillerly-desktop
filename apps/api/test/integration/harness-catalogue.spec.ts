import { RunnerOwnersService } from '../../src/runners/runner-owners.service';
import { HarnessLoginUtils } from '../../src/harnesses/utils/harness-login.utils';
import { OptionalUtils as OwnersOptionalUtils } from '../../src/common/utils/optional.utils';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import type { CredentialsService } from '../../src/credentials/credentials.service';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import type { HarnessDescriptor } from '../../src/harnesses/descriptors/harness-descriptor.port';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { HarnessMapper } from '../../src/harnesses/harness.mapper';
import { HarnessUsageService } from '../../src/harnesses/harness-usage.service';
import { HarnessesService } from '../../src/harnesses/harnesses.service';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PrismaHarnessRepository } from '../../src/harnesses/prisma/prisma-harness.repository';
import { HarnessCatalogueUtils } from '../../src/harnesses/utils/harness-catalogue.utils';
import { HarnessReadinessUtils } from '../../src/harnesses/utils/harness-readiness.utils';
import { HarnessSelectionUtils } from '../../src/harnesses/utils/harness-selection.utils';
import { HarnessUsageUtils } from '../../src/harnesses/utils/harness-usage.utils';
import { RunnerAskUtils } from '../../src/harnesses/utils/runner-ask.utils';
import { RunnerPresenceService } from '../../src/runners/runner-presence.service';
import type { RunnerRepository } from '../../src/runners/runner.repository';
import { RunnerAnswerUtils } from '../../src/runners/utils/runner-answer.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { currentMember, migratedDatabase, type TestDatabase, tenancyOver } from './database';

// The catalogue of harnesses and models the bootstrap ensures, on a migrated PostgreSQL database:
// ensured twice, Claude Code and OpenAI Codex are there once with the four Claude models, and
// Claude Opus 5.5 is the default model of a member who chose none.
let db: TestDatabase;
let harnesses: HarnessesService;

beforeAll(async () => {
  db = await migratedDatabase();
  const registry = new HarnessDescriptors([
    { key: 'claude', readsUsage: true } as unknown as HarnessDescriptor,
  ]);
  const mapper = new HarnessMapper(
    new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils())),
    new JsonUtils(),
    new HarnessCatalogueUtils(),
    new HarnessLoginUtils(),
  );
  const repository = new PrismaHarnessRepository(
    db.prisma,
    mapper,
    db.transactions,
    new PrismaErrorsUtils(),
  );
  // Whose a member's work's Runner is, over the real members (D175).
  const owners = new RunnerOwnersService(tenancyOver(db.prisma).members, new OwnersOptionalUtils());
  const presence = new RunnerPresenceService(
    { seen: () => Promise.resolve() } as unknown as RunnerRepository,
    owners,
    new ErrorUtils(),
    new OwnersOptionalUtils(),
  );
  const answers = new RunnerAnswerUtils();
  harnesses = new HarnessesService(
    repository,
    mapper,
    registry,
    { harnessApiKey: () => Promise.resolve(null) } as unknown as CredentialsService,
    new HarnessUsageService(
      repository,
      registry,
      presence,
      owners,
      new HarnessUsageUtils(),
      answers,
    ),
    new HarnessReadinessUtils(new CredentialExpiryUtils(new DateFormatUtils())),
    new HarnessSelectionUtils(),
    new RunnerAskUtils(),
    answers,
    presence,
    owners,
    new HarnessCatalogueUtils(),
  );
}, 60_000);

afterAll(() => db.close());

// The catalogue every start ensures (D44): its rows are the person's data, so a refactor of where
// the code keeps it must leave them byte for byte as they were.
describe('The catalogue of harnesses and models the bootstrap ensures, on a migrated PostgreSQL database', () => {
  test('Given a new database, when the defaults are ensured twice, then Claude Code and OpenAI Codex are there with the four Claude models, and Claude Opus 5.5 is the default model of a member who chose none', async () => {
    await harnesses.ensureDefaults();
    await harnesses.ensureDefaults();

    const rows = await db.prisma.harness.findMany({
      select: {
        key: true,
        name: true,
        description: true,
        available: true,
        models: {
          select: { key: true, name: true },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: { key: 'asc' },
    });
    expect(rows).toEqual([
      {
        key: 'claude',
        name: 'Claude Code',
        description:
          'Anthropic Claude Code CLI: the one bundled with the VS Code extension, or the claude in PATH.',
        available: true,
        models: [
          { key: 'claude-opus-5-5', name: 'Claude Opus 5.5' },
          { key: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
          { key: 'claude-fable-5-1', name: 'Claude Fable 5.1' },
          { key: 'claude-haiku-4-5-20251001', name: 'Claude Haiku 4.5' },
        ],
      },
      {
        key: 'codex',
        name: 'OpenAI Codex',
        description: 'OpenAI Codex CLI, for ChatGPT accounts. Coming soon.',
        available: false,
        models: [],
      },
    ]);

    const developer = await currentMember(db.prisma, DEVELOPMENT_SEED.memberId);
    const views = await harnesses.list(developer);
    const claude = views.find((view) => view.key === 'claude');
    const defaultModel = claude?.models.find(
      (model) => model.id === claude.configuration.defaultModelId,
    );
    expect(defaultModel?.key).toBe('claude-opus-5-5');
    expect(views.find((view) => view.key === 'codex')?.configuration.defaultModelId).toBeNull();
    // The names the Harness page says Claude Code with, from its plug-in.
    expect(claude?.guidance).toMatchObject({
      account: 'Claude',
      keyVendor: 'Anthropic',
      apiKeyEnv: 'ANTHROPIC_API_KEY',
    });
  });
});
