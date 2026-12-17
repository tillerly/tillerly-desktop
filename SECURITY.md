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

## Known limits

What a session may do is confined on your machine, and confined is not isolated. These limits are known:
a report that shows one reaching further than it says here is welcome.

- **A session reads most of your home folder.** It never reads the usual places of credentials (SSH keys,
  the clouds' and the registries' logins, the browsers' profiles, every `.env`), but any other file is
  readable to its commands.
- **The keychain answers from inside the sandbox.** On macOS a session's command can read Claude Code's
  own login there without asking you.
- **A package registry takes uploads.** A session reaches the public registries, and Tillerly does not
  see what is sent to them.
- **One temporary folder is shared** by all the sessions of a person.
- **On GitHub, the tools for issues work on pull requests too.** When your tickets are GitHub issues, only
  its instructions keep an agent from commenting on a pull request, or on an issue of another repository
  your token reaches. It cannot change code or merge that way.
- **On a public repository, a session reads every comment of an issue.** When your tickets are GitHub or
  GitLab issues, only who may write in the repository starts a session with a comment, but an agent that
  reads the issue reads what strangers wrote there too. On a pull request it reads only who is heard.
- **Outside the sandbox nothing holds**: a command you allow there, in your Policy or when a session asks,
  reaches every file and every host of your machine.
- **Linux is not tried yet** as macOS is: no Linux version is released before it.

What is done about each is in the backlog of
[documents/security.md](documents/security.md#against-the-standards).

## Supported versions

A fix is released as a new version of Tillerly Desktop, and only the latest version receives it.
Tillerly Desktop announces a newer version and asks before it downloads and installs it: take the
update.
