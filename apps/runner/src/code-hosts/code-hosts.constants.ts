// The code hosts no session reaches, beside its job's hosts and those of its clones' remotes (D176):
// the job can only add to them. The one place of the Runner that names a code host: its sessions' code
// never does.
export const CODE_HOSTS_UNREACHABLE: readonly string[] = [
  'github.com',
  'gitlab.com',
  'bitbucket.org',
  'ssh.github.com',
  'altssh.gitlab.com',
  'api.github.com',
];

// A code host's anonymous downloads, which every confined session reaches as a registry (D202): an
// archive of a public repository, a file of one, a release's asset. Named one by one, never the code
// host's own name, which reads and writes code with a login.
export const CODE_HOST_DOWNLOADS: readonly string[] = [
  'codeload.github.com',
  '*.githubusercontent.com',
];
