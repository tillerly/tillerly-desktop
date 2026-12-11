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
