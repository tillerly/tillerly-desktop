> **Not released yet.** The first version is being prepared: there is nothing to download, and it
> is not to be relied on yet. What its security does not cover is written in
> [the known limits](SECURITY.md#known-limits).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="design/dashboard/brand/tillerly-lockup-white.svg">
  <img src="design/dashboard/brand/tillerly-lockup-black.svg" alt="Tillerly" width="240">
</picture>

# Hand off the work. Keep the decisions.

Tillerly is a desktop application that puts AI agents to work on your software projects. They look
for bugs, plan changes with you, write the code and follow up on the review. You approve the plan,
test the result and merge it. It all runs on your own computer.

**[Website](https://tillerly.dev)** · **[Documentation](https://tillerly.dev/docs/)**

## Meet the agents

| Agent | What it does for you |
| --- | --- |
| **Triage** | Reads the errors of your live product and files one bug for each new one, with its cause and a suggested fix |
| **Planner** | Talks a change through with you, reads your code, and drafts the tickets to build it |
| **Publisher** | Writes the tickets and the decisions you approved where your team keeps them |
| **Resolver** | Builds a ticket on a branch of its own, runs your project's checks, and works through the review comments. Up to five work at once |

## From a ticket to finished work

Every ticket goes through the same seven steps, and you can see where each one is.

| Step | What happens |
| --- | --- |
| 1. **Plan & revision** | The planner reviews the ticket with you, and asks what it cannot decide alone. You can skip it |
| 2. **Publish** | If the plan changed the ticket, the new version goes to your tracker, when **you** say so |
| 3. **Resolve** | A resolver writes the code and runs the checks |
| 4. **Pull request** | **You** open it. The resolver fixes the comments it can confirm, drafts the replies, and leaves the rest to you |
| 5. **CI** | Your automatic build runs. If it fails, one click sends the resolver to fix it |
| 6. **QA** | **You** try the change, and say it works |
| 7. **Merged** | **You** merge it, and Tillerly closes its side of the ticket |

## You stay in control

- **You have the last word.** Opening the pull request, replying to the reviewers and merging are yours.
  No agent can merge.
- **It asks you.** When an agent needs a decision, it stops, and its question waits for you with a
  recommended answer.
- **You see everything.** Each session shows what the agent did and an estimate of what it cost.
- **Your data stays with you.** Your projects, logs and credentials are kept on your computer, the
  credentials encrypted. What an agent reads goes to the AI model, through your own Claude account,
  and it uses the services you connect with your credentials.
- **Agents work inside limits.** The commands they run are confined by a sandbox. They write only where
  they work and in the tools' caches, never read the usual places passwords and keys are kept, and reach only the public package
  registries and the addresses you allow. It is a fence, not a separate computer: a command can still
  ask your system's keychain, for one. [The known limits](SECURITY.md#known-limits) say what it does
  not stop.

## Works with

| For | You can use |
| --- | --- |
| **AI agent** | Claude Code |
| **Code** | GitHub, GitLab, Bitbucket |
| **Tickets** | Jira, GitHub Issues, GitLab Issues |
| **Builds** | GitHub Actions, GitLab CI/CD, Buildkite |
| **Documentation** | Confluence |
| **Error logs** | Datadog |

## Get started

You need a Mac or a Linux computer (Windows is not supported), [Claude
Code](https://claude.com/claude-code) with your Claude account or an Anthropic API key, and git.

1. Install Tillerly Desktop. The first version, for the Mac, will be on the
   [releases page](https://github.com/tillerly/tillerly-desktop/releases). Until then, and on Linux, you
   can [build it from the code](CONTRIBUTING.md#build-the-installer).
2. Follow [Getting started](https://tillerly.dev/docs/), which takes you to your first ticket.

Tillerly itself is free and open source. What the agents use counts on your own Claude plan or API key.

## Documentation

How to use Tillerly is documented at **[tillerly.dev/docs](https://tillerly.dev/docs/)**:

- **Start**: [Getting started](https://tillerly.dev/docs/) ·
  [Connectors](https://tillerly.dev/docs/connectors/)
- **Use**: [Work](https://tillerly.dev/docs/work/) ·
  [The Builder](https://tillerly.dev/docs/builder/) · [Plans](https://tillerly.dev/docs/plans/) ·
  [Triage](https://tillerly.dev/docs/triage/) · [Outcomes](https://tillerly.dev/docs/outcomes/)
- **Stay safe**: [Security and data](https://tillerly.dev/docs/security/) ·
  [Policies](https://tillerly.dev/docs/policies/) ·
  [Sandboxing agents](https://tillerly.dev/docs/guides/sandbox/)

## Development

Tillerly is open source, under the [Apache License 2.0](LICENSE).

- **Run it from the code, or change it**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **Understand how it works inside**: [the guides](guides/README.md)
- **Report a vulnerability**, privately: [SECURITY.md](SECURITY.md)
- **Use the name or the logo**: [TRADEMARKS.md](TRADEMARKS.md)
