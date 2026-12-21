// The registries every confined session reaches (D202), as the API and the Runner must agree on them:
// the Runner's proxy passes them, and the API answers a destination rule that names one that it is
// reached already (D226). A code host's anonymous downloads are among them: an archive of a public
// repository, a file of one, a release's asset — named one by one, never the code host's own name,
// which reads and writes code with a login.
export const CODE_HOST_DOWNLOADS: readonly string[] = [
  'codeload.github.com',
  '*.githubusercontent.com',
];

// The registries, on REGISTRY_PORT: the public registries of the usual ecosystems and the containers',
// then a code host's anonymous downloads (CODE_HOST_DOWNLOADS; the code hosts with a login stay
// unreachable, D87). Every other host is a destination of the member's Policy, or asked of them. A name
// as a destination rule writes it: the host itself, `*.host` for every name below it.
export const REGISTRY_HOSTS: readonly string[] = [
  // npm
  'registry.npmjs.org',
  'registry.yarnpkg.com',
  'nodejs.org',
  // PyPI
  'pypi.org',
  'files.pythonhosted.org',
  // Maven and Gradle
  'repo.maven.apache.org',
  'repo1.maven.org',
  'plugins.gradle.org',
  'services.gradle.org',
  // Go
  'proxy.golang.org',
  'sum.golang.org',
  // Rust
  'crates.io',
  'index.crates.io',
  'static.crates.io',
  // RubyGems
  'rubygems.org',
  'index.rubygems.org',
  // Containers
  'registry-1.docker.io',
  'auth.docker.io',
  'production.cloudflare.docker.com',
  'ghcr.io',
].concat(CODE_HOST_DOWNLOADS);
export const REGISTRY_PORT = 443;
