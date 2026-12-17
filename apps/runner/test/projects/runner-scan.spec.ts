import { execFileSync } from 'node:child_process';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { RepositoryScannerUtils } from '../../src/projects/utils/repository-scanner.utils';
import type { ControlPlane } from '../../src/control-plane/control-plane.port';
import { ApiRefused } from '../../src/control-plane/control-plane.errors';
import { RunnerScanService } from '../../src/projects/runner-scan.service';
import { CoalesceUtils } from '../../src/common/utils/coalesce.utils';
import type { RunnerScanBody } from '../../src/protocol/runs/remote-runner/remote-runner.types';
import { codeHostOnDisk } from './code-host-on-disk';
import { gitUtils } from '../common/runner-utils';
import { RealPathUtils } from '../../src/projects/utils/real-path.utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';
import { TextUtils } from '../../src/common/utils/text.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// `RunnerScanService`, the member's folder listed on the Runner's machine (D85), over real clones
// and a control plane stood in: an ask heard on the stream answered with the repositories, the
// branch each starts from and the projects' folders it looks at; a folder that is not one, a
// configuration not answered and a listing the API refuses each answered with why, for the same
// ask; a remote's credentials never sent; git's variables of the Runner's environment never read; a
// Runner revoked answering no ask of its last member.
let base: string;
let repos: string;
let sent: RunnerScanBody[];
// The member's settings as the control plane answers them: their folder and their projects' folders.
let folder: string | null;
let projectPaths: string[];

const ASKED = new Date('2026-10-19T10:00:00.000Z');
// The tenant whose page asked (D175): carried back with the listing.
const TENANT = 'tenant-acme';

// The Runner's scan over a real folder, its control plane a client that keeps what it is sent — and
// refuses the first `refusals` of it, as the API would.
let refusals: ApiRefused[];
const scans = (
  configuration: () => Promise<unknown> = () =>
    Promise.resolve({ repositoriesFolder: folder, projectPaths, harnesses: [] }),
) =>
  new RunnerScanService(
    {
      configuration,
      scan: (body: RunnerScanBody) => {
        sent.push(body);
        const refusal = refusals.shift();
        return refusal === undefined ? Promise.resolve() : Promise.reject(refusal);
      },
    } as unknown as ControlPlane,
    new RepositoryScannerUtils(
      gitUtils(),
      new RealPathUtils(new FileFailureUtils()),
      new OptionalUtils(),
    ),
    new ErrorUtils(),
    new TextUtils(),
    new CoalesceUtils(),
  );

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'atw-runner-scan-')));
  // The member's clone of acme's checkout, on develop, in their folder.
  codeHostOnDisk(base);
  repos = join(base, 'repos');
  folder = repos;
  projectPaths = [join(repos, 'checkout'), join(repos, 'gone'), join(base, 'elsewhere', 'other')];
  sent = [];
  refusals = [];
});

afterEach(() => rm(base, { recursive: true, force: true }));

describe("RunnerScanService: the member's folder, listed on the Runner's machine (D85)", () => {
  test('Given an ask heard on the stream, when the folder is listed, then its repositories, the branch each starts from and the projects it looks at are sent, with that ask', async () => {
    const service = scans();
    service.heard({ askedAt: ASKED, tenantId: TENANT });

    await service.send();

    expect(sent).toEqual([
      {
        askedAt: ASKED,
        tenantId: TENANT,
        scan: {
          outcome: 'listed',
          root: repos,
          repositories: [
            {
              name: 'checkout',
              path: join(repos, 'checkout'),
              remoteUrl: join(base, 'host', 'checkout.git'),
              baseBranch: 'develop',
            },
          ],
          // the folder of a project gone from it is looked at; one of another folder is not
          inFolder: [join(repos, 'checkout'), join(repos, 'gone')],
        },
      },
    ]);
  });

  test('Given a folder that is not one, when it is listed, then why is sent, in its words', async () => {
    folder = join(base, 'nowhere');
    const service = scans();
    service.heard({ askedAt: ASKED, tenantId: TENANT });

    await service.send();

    expect(sent).toEqual([
      {
        askedAt: ASKED,
        tenantId: TENANT,
        scan: { outcome: 'failed', message: `${join(base, 'nowhere')} is not a folder` },
      },
    ]);
  });

  test('Given a remote with credentials in it, when the folder is listed, then its remote is sent without them: they never leave the machine', async () => {
    execFileSync('git', [
      '-C',
      join(repos, 'checkout'),
      'remote',
      'set-url',
      'origin',
      'https://member:secret-token@bitbucket.org/acme/checkout.git',
    ]);
    const service = scans();

    await service.send();

    expect(JSON.stringify(sent)).not.toContain('secret-token');
    expect(sent[0]?.scan).toMatchObject({
      repositories: [{ remoteUrl: 'https://bitbucket.org/acme/checkout.git' }],
    });
  });

  test("Given the Runner started with git's variables pointing at another repository, when the folder is listed, then each repository is read as itself", async () => {
    execFileSync('git', ['init', '--quiet', join(repos, 'other')]);
    vi.stubEnv('GIT_DIR', join(base, 'host', 'checkout.git'));
    const service = scans();

    await service.send().finally(() => vi.unstubAllEnvs());

    expect(sent[0]?.scan).toMatchObject({
      repositories: [
        { name: 'checkout', remoteUrl: join(base, 'host', 'checkout.git') },
        { name: 'other', remoteUrl: null },
      ],
    });
  });

  test('Given the control plane not answering its configuration, when the folder is asked for, then why is sent all the same', async () => {
    const service = scans(() => Promise.reject(new ApiRefused(500, null, 'Internal error')));
    service.heard({ askedAt: ASKED, tenantId: TENANT });

    await service.send();

    expect(sent).toEqual([
      {
        askedAt: ASKED,
        tenantId: TENANT,
        scan: { outcome: 'failed', message: 'The API answered 500: Internal error' },
      },
    ]);
  });

  test('Given the API refusing the listing, when it is sent, then the refusal is sent in its place, for the same ask: the member reads why', async () => {
    refusals = [new ApiRefused(409, 'SCAN_OF_ANOTHER_FOLDER', 'Your folder changed')];
    const service = scans();
    service.heard({ askedAt: ASKED, tenantId: TENANT });

    await service.send();

    expect(sent.map(({ askedAt, scan }) => [askedAt, scan.outcome])).toEqual([
      [ASKED, 'listed'],
      [ASKED, 'failed'],
    ]);
    expect(sent[1]?.scan).toEqual({
      outcome: 'failed',
      message: 'The API answered 409: Your folder changed',
    });
  });

  test('Given the Runner revoked after an ask, when it lists the folder for its next member, then no ask of the last one is answered', async () => {
    const service = scans();
    service.heard({ askedAt: ASKED, tenantId: TENANT });
    service.forget();

    await service.send();

    expect(sent.map((body) => body.askedAt)).toEqual([null]);
  });

  test('Given the Runner revoked while its listing is being sent, when the API refuses it, then the refusal is not sent in its place', async () => {
    const service = scans();
    // Revoked as the listing reaches the API, whose refusal comes back after.
    refusals.shift = () => {
      service.forget();
      return new ApiRefused(401, 'RUNNER_REVOKED', 'Revoked');
    };
    service.heard({ askedAt: ASKED, tenantId: TENANT });

    await service.send();

    expect(sent).toHaveLength(1);
  });

  test('Given the Runner revoked while it lists the folder, when the listing ends, then it is not sent: it is the last member’s', async () => {
    let answer = (): void => undefined;
    const answered = new Promise<unknown>((resolve) => {
      answer = () => resolve({ repositoriesFolder: folder, projectPaths, harnesses: [] });
    });
    const service = scans(() => answered);
    service.heard({ askedAt: ASKED, tenantId: TENANT });

    const listing = service.send();
    service.forget();
    answer();
    await listing;

    expect(sent).toEqual([]);
  });
});
