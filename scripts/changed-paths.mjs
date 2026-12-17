import { execFileSync } from 'node:child_process';

// The paths a change moved, for the checks that follow it: `docs:changed` (check-documents.mjs) and
// `e2e:changed` (check-e2e.mjs). On a machine, the working tree against HEAD, and the untracked files.
// In a pull request's CI, whose working tree is the commit under test and holds no change of its own,
// the commits since the base branch too: TILLERLY_CHANGES_BASE names that branch
// (`TILLERLY_CHANGES_BASE=origin/main npm run verify`, .github/workflows/verify.yml), and git's merge
// base with it is where the change starts.
//
// Every path is listed, a deleted one too: each check reads what it needs of them.
//
// The variable naming the branch a pull request is compared with.
export const CHANGES_BASE = 'TILLERLY_CHANGES_BASE';

const gitIn = (checkout) => (args) =>
  execFileSync('git', ['-C', checkout].concat(args), { encoding: 'utf8' }).trim();

const linesOf = (output) => output.split('\n').filter(Boolean);

// Before the first commit there is no HEAD: everything is untracked, and listed as such.
const hasHead = (git) => {
  try {
    git(['rev-parse', '--verify', '--quiet', 'HEAD']);
    return true;
  } catch {
    return false;
  }
};

// The commits since the merge base with `base`; none when no base is named.
const committedSince = (git, base) =>
  base ? linesOf(git(['diff', '--name-only', `${base}...HEAD`])) : [];

const uncommitted = (git) => (hasHead(git) ? linesOf(git(['diff', '--name-only', 'HEAD'])) : []);

// Where a change starts: git's merge base with `base`, or HEAD when none is named.
const startOf = (git, base) => (base ? git(['merge-base', base, 'HEAD']) : 'HEAD');

// What `path` held where the change starts, its ends trimmed, or null when it was not there.
export const contentBeforeOf = (checkout, path, base) => {
  const git = gitIn(checkout);
  const held = hasHead(git) && git(['ls-tree', '--name-only', startOf(git, base), '--', path]);
  return held ? git(['show', `${startOf(git, base)}:${path}`]) : null;
};

// Every path changed in `checkout`: the commits since `base` when one is named, the working tree
// against HEAD, the untracked files; each once, in that order.
export const changedPathsOf = (checkout, base) => {
  const git = gitIn(checkout);
  const all = [
    committedSince(git, base),
    uncommitted(git),
    linesOf(git(['ls-files', '--others', '--exclude-standard'])),
  ].flat();
  return Array.from(new Set(all));
};

// The paths changed in `checkout`, against the base the environment names, if any.
export const changedPathsFrom = (checkout, env) => changedPathsOf(checkout, env[CHANGES_BASE]);
export const contentBeforeFrom = (checkout, path, env) =>
  contentBeforeOf(checkout, path, env[CHANGES_BASE]);
