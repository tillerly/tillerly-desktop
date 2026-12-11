# Security policy

Tillerly runs on your machine with your credentials: it holds the tokens of your code hosts, trackers
and CI, and starts AI agents that run commands in your repositories. What it must hold, and how it
holds it, is in [documents/security.md](documents/security.md).

## Reporting a vulnerability

Report it privately, through GitHub's private vulnerability reporting: the repository's **Security**
tab, **Report a vulnerability**. Never in an issue, a pull request or a discussion, which anybody can
read before a fix exists.

Say what you can of:

- the version of Tillerly Desktop, or the commit you built;
- the platform: macOS or Linux, and its version;
- the steps that reproduce it, from a fresh installation if you can;
- what it gives whoever uses it — a page in your browser, a ticket an agent reads, a comment on a
  pull request, an agent's session, another process on the machine —, and what it reaches: a
  credential, a repository, a command outside the sandbox, another member's data.

The report and what follows it stay private until a fix is released.

## Supported versions

A fix is released as a new version of Tillerly Desktop, and only the latest version receives it.
Tillerly Desktop announces a newer version and asks before it downloads and installs it: take the
update.
