import { describe, expect, test } from 'vitest';
import { checkoutRequestSchema } from '../../src/protocol/projects/projects.validators';

// What a job may carry to git, as `checkoutRequestSchema` parses it before git sees any of it
// (D83): a clone URL with an option, the `ext` transport, a local path, `..` in a path or as a
// host, or a password becomes none, the job still taken; a base branch git takes is kept, any other
// none; the path of the account's SSH key kept when nothing a shell reads is in it, else none, and
// none from an API that sends none; a job with no source refused.
interface ProjectFields {
  cloneUrl?: string | null;
  baseBranch?: string | null;
}

// The project of a job: its clone URL and its base branch as the case gives them, else the usual.
const projectWith = ({ cloneUrl, baseBranch }: ProjectFields) => ({
  id: 'project-1',
  name: 'checkout',
  remoteUrl: 'https://bitbucket.org/acme/checkout.git',
  cloneUrl: cloneUrl === undefined ? 'git@bitbucket.org:acme/checkout.git' : cloneUrl,
  baseBranch: baseBranch === undefined ? 'develop' : baseBranch,
});

// A triage of a project of the code host, as a job carries it to the Runner.
const requestWith = (project: ProjectFields) => ({
  kind: 'repository',
  source: 'code_host',
  project: projectWith(project),
});

// What the Runner takes of the job's project, once parsed.
const parsedProject = (project: ProjectFields) => {
  const request = checkoutRequestSchema.parse(requestWith(project));
  return request.kind === 'repository' ? request.project : null;
};

// The SSH key a job names for its project's code host account, as the Runner takes it once parsed.
const parsedKeyOf = (sshKeyPath: string | null) => {
  const request = checkoutRequestSchema.parse({
    kind: 'repository',
    source: 'code_host',
    project: {
      id: 'project-1',
      name: 'checkout',
      remoteUrl: 'https://github.com/acme/checkout.git',
      cloneUrl: 'git@github.com:acme/checkout.git',
      baseBranch: 'develop',
      sshKeyPath,
    },
  });
  return request.kind === 'repository' ? request.project.sshKeyPath : undefined;
};

// A ticket of a resolver's job: its key and its branch (sessionTicketSchema).
interface JobTicket {
  key: string;
  branch: string;
}

describe('The checkout a job carries, as the Runner parses it before git sees any of it (D83)', () => {
  test.each([
    ['an SSH URL', 'git@bitbucket.org:acme/checkout.git'],
    ['an ssh:// URL with a port', 'ssh://git@bitbucket.example:7999/acme/checkout.git'],
    ['an HTTPS URL', 'https://bitbucket.org/acme/checkout.git'],
  ])('Given %s to clone from, when the job is parsed, then git is given it', (_, cloneUrl) => {
    expect(parsedProject({ cloneUrl })?.cloneUrl).toBe(cloneUrl);
  });

  test.each([
    ['an option of git', '--upload-pack=touch /tmp/x'],
    ['a command of the ext transport', 'ext::sh -c touch% /tmp/x'],
    ['a local repository', 'file:///Users/someone/secrets.git'],
    ['a local path', '/Users/someone/secrets.git'],
    ['a way out of the clones folder by its path', 'git@bitbucket.org:acme/../../outside.git'],
    ['a way out of the clones folder by its host', 'git@..:acme/outside.git'],
    ['a host of one dot', 'https://./acme/outside.git'],
    ['a host that git would read as an option', 'git@-oProxyCommand=x:acme/checkout.git'],
    ['a segment that git would read as an option', 'git@bitbucket.org:-acme/checkout.git'],
    ['a user and a password in the URL', 'https://user:secret@bitbucket.org/acme/checkout.git'],
    ['an SSH user with no colon, a local path to git', 'git@bitbucket.org/acme/checkout.git'],
  ])(
    'Given %s to clone from, when the job is parsed, then git never sees it: the project has none, and the job is still taken',
    (_, cloneUrl) => {
      expect(parsedProject({ cloneUrl })?.cloneUrl).toBeNull();
    },
  );

  test.each([
    ['a branch', 'develop'],
    ['a branch in a folder', 'release/2026.10'],
    ['a branch with a plus', 'release/v1+hotfix'],
    ['a branch of letters beyond ASCII', 'feature/über'],
  ])('Given %s to follow, when the job is parsed, then it is followed', (_, baseBranch) => {
    expect(parsedProject({ baseBranch })?.baseBranch).toBe(baseBranch);
  });

  test.each([
    ['an option of git', '--orphan'],
    ['a range', 'main..develop'],
    ['a hidden name', '.git'],
    ['a reflog entry', 'main@{1}'],
    ['a name with a space', 'my branch'],
  ])(
    'Given %s to follow, when the job is parsed, then the remote’s default branch is followed instead, and the job is still taken — a member of the folder never loses it for a field they do not use',
    (_, baseBranch) => {
      expect(parsedProject({ baseBranch })?.baseBranch).toBeNull();
    },
  );

  test.each([
    ['under the home folder', '~/.ssh/id_work'],
    ['absolute', '/Users/someone/.ssh/id_ed25519'],
    ['of dots, dashes and underscores', '~/.ssh/work-account_2.key'],
  ])(
    'Given the SSH key of the project’s account %s, when the job is parsed, then git is given it',
    (_, sshKeyPath) => {
      expect(parsedKeyOf(sshKeyPath)).toBe(sshKeyPath);
    },
  );

  test.each([
    ['none', null],
    ['a command after the path', '/tmp/k; rm -rf ~'],
    ['a space', '~/.ssh/my key'],
    ['a quote', "~/.ssh/id_work' -o ProxyCommand=x '"],
    ['a substitution', '~/.ssh/$(touch x)'],
    ['a relative path', '.ssh/id_work'],
    ['an option of ssh', '-oProxyCommand=x'],
    ['a path longer than a key’s may be', `/${'k'.repeat(255)}`],
  ])(
    'Given %s as the SSH key of the project’s account, when the job is parsed, then git runs with the machine’s login, and the job is still taken',
    (_, sshKeyPath) => {
      expect(parsedKeyOf(sshKeyPath)).toBeNull();
    },
  );

  test('Given a job from an API that names no SSH key, when it is parsed, then git runs with the machine’s login', () => {
    expect(parsedProject({})?.sshKeyPath).toBeNull();
  });

  test('Given a job with no source, when it is parsed, then it is refused: the Runner never guesses where its projects come from', () => {
    const withoutSource = { kind: 'repository', project: projectWith({}) };

    expect(checkoutRequestSchema.safeParse(withoutSource).success).toBe(false);
  });

  // A resolver's session, as its job carries its tickets (D86), on a project whose base branch is
  // develop.
  const worktreesWith = (ticket: JobTicket) => ({
    kind: 'worktrees',
    source: 'code_host',
    project: projectWith({}),
    slot: 1,
    tickets: [ticket],
  });

  test.each([
    ['a ticket of the session', { key: 'PAY-1', branch: 'fix/PAY-1' }, true],
    ['an existing branch a human chose at Start', { key: 'PAY-1', branch: 'PAY-1-spike' }, true],
    ['a key that is not one word', { key: 'PAY 1', branch: 'fix/PAY-1' }, false],
    ['the project’s base branch', { key: 'PAY-1', branch: 'develop' }, false],
    ['a branch git would read as an option', { key: 'PAY-1', branch: '--upload-pack=x' }, false],
  ])(
    'Given a resolver’s job with %s, when it is parsed, then it is taken only when the Runner may make and push that ticket’s repository (D136)',
    (_, ticket, taken) => {
      expect(checkoutRequestSchema.safeParse(worktreesWith(ticket)).success).toBe(taken);
    },
  );
});
