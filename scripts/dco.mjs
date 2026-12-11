/**
 * The Developer Certificate of Origin's check (CONTRIBUTING.md, .github/workflows/dco.yml), its pure
 * parts: text in, text out. Every commit of a pull request carries a `Signed-off-by:` trailer naming
 * its author — the same name, the same address, the address's case aside —, which `git commit -s`
 * writes. A commit that does not is named, with why, and the report ends on how to sign them all.
 * Merge commits are not read: git log is asked for none (check-dco.mjs).
 */

// The separators git log writes between the fields of a commit (%x1f) and between commits (%x1e).
export const FIELD = '\u001f';
export const RECORD = '\u001e';
// The format check-dco.mjs asks git log for: hash, author's name, author's address, message.
export const LOG_FORMAT = '%H%x1f%an%x1f%ae%x1f%B%x1e';

// A sign-off line: `Signed-off-by: Ada Lovelace <ada@acme.example>`.
const SIGN_OFF = /^Signed-off-by:\s*(.+?)\s*<([^<>\s]+)>\s*$/gim;

// How many characters of a hash name a commit in the report.
const SHORT_HASH = 12;

// The commits of git log's output in LOG_FORMAT, each its hash, author and message.
export const commitsOf = (log) =>
  log
    .split(RECORD)
    .map((record) => record.replace(/^\n+/, ''))
    .filter((record) => record.trim() !== '')
    .map((record) => {
      const fields = record.split(FIELD);
      return { hash: fields[0], name: fields[1], email: fields[2], message: fields[3] ?? '' };
    });

// Every sign-off of a message, its name and address.
export const signOffsOf = (message) =>
  Array.from(message.matchAll(SIGN_OFF)).map((match) => ({ name: match[1], email: match[2] }));

const sameAuthor = (commit) => (signOff) =>
  signOff.name === commit.name && signOff.email.toLowerCase() === commit.email.toLowerCase();

// Why a commit is refused, or null when one of its sign-offs is its author's.
export const refusalOf = (commit) => {
  const signOffs = signOffsOf(commit.message);
  if (signOffs.some(sameAuthor(commit))) return null;
  const author = `${commit.name} <${commit.email}>`;
  return signOffs.length === 0
    ? `no Signed-off-by line; it needs "Signed-off-by: ${author}"`
    : `signed off by someone other than its author, ${author}`;
};

const firstLineOf = (message) => message.split('\n')[0];

// The report of the commits refused, or null when every one is signed off by its author.
export const dcoReportOf = (commits, base) => {
  const refused = commits
    .map((commit) => ({ commit, refusal: refusalOf(commit) }))
    .filter((checked) => checked.refusal !== null);
  if (refused.length === 0) return null;
  return [
    `${refused.length} of ${commits.length} commits are not signed off by their author (the DCO, CONTRIBUTING.md):`,
    '',
  ]
    .concat(
      refused.map(
        (checked) =>
          `  ${checked.commit.hash.slice(0, SHORT_HASH)} ${firstLineOf(checked.commit.message)}\n      ${checked.refusal}`,
      ),
    )
    .concat([
      '',
      'Sign every commit of the branch, then push it again:',
      '',
      `  git rebase --signoff ${base}`,
      '  git push --force-with-lease',
      '',
      "and from now on commit with `git commit -s`. Each sign-off must name the commit's author, as",
      'git config user.name and user.email say it.',
    ])
    .join('\n');
};
