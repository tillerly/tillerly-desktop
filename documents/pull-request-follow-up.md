# Pull request follow-up

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/pull-request-follow-up.md](generated/pull-request-follow-up.md) (D190).

Once a resolver has pushed a ticket, two loops of the [Delivery](../CONTEXT.md#delivery) context watch it, so that its status stays right and a reviewer or a human answer reaches the resolver in minutes:
- the **pull request watch** (D192) reads each member's open pull requests once a tick on each code host (Bitbucket, GitHub or GitLab), and on that read runs its two steps:
  - the **pull request sync** follows each ticket's PR;
  - the **review listener** watches the comments of the open PRs;
- the **answer listener** watches the comments, on their tracker, of the tickets whose pull request is open (D82). It does not watch the tickets left `needs_human` (D159): a resolver's questions are answered on Work, and the answer resumes the ticket at once ([below](#answers-on-work-and-failed-sessions-d159)).

The two listeners — the watch's review step and the answer listener — do not run the resolver themselves. They queue a **follow-up session** on the slot that holds the ticket, through the run queue of the Agent Runtime ([runs](runs.md)). A follow-up session is a **review session** or a **resumption**: the ticket's status when the session is prepared decides which.

The rules come from [Policies](../CONTEXT.md#policies) ("Review listening", "Answer listening") and [Decisions](../CONTEXT.md#decisions): the service follows pull requests itself; it listens to PR comments and starts the resolver; it follows up a ticket whose pull request is open when someone writes on its tracker; a resolver's session that stops asks its member on Work, not the ticket, and their answer resumes it (D159); what the resolver cannot answer goes to the dashboard only.

## The loops

Both are `@Interval` handlers that extend `TenantPeriodicJob` ([background-work](background-work.md), D192): run once per organization that has tickets for them (`tenantsToSync`, `tenantsWaitingForAnswers`: each selection below is of that organization, and a code host that refuses one organization's credential ends only its share of the tick), a tick still running when the next fires skipped, and any error kept inside the tick, logged `<loop>: <cause>` or `<loop>: <organization id>: <cause>`, so the next tick tries again. Their cadences are constants of [`follow-up.constants.ts`](../apps/api/src/follow-up/follow-up.constants.ts): `PULL_REQUEST_WATCH_MS`, 2 minutes, since it stays a poll online (D108) and a merge it sees unblocks a plan's next ticket; `ANSWER_LISTEN_MS`, the same, so that an answer on the tracker is followed up as soon as a review comment would be. The loops read and write the tickets and human actions only through `TicketQueriesService`, `FollowedTicketRepository` and `HumanActionsService` ([delivery](delivery.md)).

| Loop | Interval id, cadence | Selects | Does | On error |
| --- | --- | --- | --- | --- |
| `PullRequestWatchService.watch` | `pull-request-watch`, `PULL_REQUEST_WATCH_MS` = 2 min (D108, D192) | `TicketQueriesService.toSync` (`TO_SYNC` of [`prisma-ticket.queries.ts`](../apps/api/src/work/tickets/prisma/prisma-ticket.queries.ts)): tickets of `PULL_REQUEST_FOLLOWED` (`pushed`, `pr_open`, [`work.constants.ts`](../apps/api/src/work/work.constants.ts)) whose project has a `codeHostRepo`, enabled or not, present or not; each record says whether its project is enabled, present and has a resolver configuration with `followComments: true` | for each member, each code host of theirs, one read of their open pull requests (the walk), then for each repository the **sync** — `pushed` → `pr_open` \| `merged` \| `declined`, `pr_open` → `merged` \| `declined` — and the **review listener**, on the `pr_open` tickets with a pull request whose project is enabled, present and follows comments: new comments by someone other than the member → the ticket's follow-up session, a review or a fix of the build while its head build is red | a code host of a member or a repository that fails alone is a warning, `pull-request-watch: <code host\|repo>: …`, a ticket `pull-request-sync: <KEY>: …` or `review-listener: <KEY>: …`, and is skipped; a failure of the code host as a whole (a `CodeHostError` with no status, or `401`) **ends the organization's share of the tick** in silence; anything else that ends it is an error, `pull-request-watch: …`, or `pull-request-watch: <organization id>: …` (`VendorFailureUtils`, below) |
| `AnswerListenerService.listen` | `answer-listener`, `ANSWER_LISTEN_MS` = 2 min | `TicketQueriesService.waitingForAnswers` (`WAITING_FOR_ANSWERS`): tickets of `FOLLOWED_ON_TRACKER` (`pr_open` alone, D159, [`work.constants.ts`](../apps/api/src/work/work.constants.ts)) whose project is enabled, present, and has a resolver configuration with `followComments: true`, each with its project's tracker (`WaitingTicket`, D192) | a comment on its tracker written after the end of its last session → its follow-up, a review (or a fix of a red build) | per ticket (`VendorFailureUtils.isolate`): a `TrackerError` (a `JiraError` for Jira) with no status (unreachable, no credential, expired, no site) or `401` **ends that organization's share of the tick**, silently. Any other error is a warning, `answer-listener: <KEY>: …`, and the loop goes on to the next ticket. A failure of an organization's selection is an error, `answer-listener: <organization id>: …`; of the organizations' selection, `answer-listener: …` |

**Follow comments** is `ProjectConfiguration.followComments` (column `follow_reviews`, default `true`), set on the Projects page ([workspace](workspace.md)): the configuration holds nothing else.

**Where the loops are.** The watch's walk and its sync, and the build sync, are families of `WorkModule` (`PULL_REQUEST_SYNC`, `BUILDS`), which exports what the follow-up and the Builder read of them (`TicketQueriesService`, `PullRequestWalkService`, `PullRequestSyncService` and its `refresh`, `HumanActionsService`, `TicketSessionsUtils`, `BuildStateUtils`, `VendorFailureUtils`). The watch, its review listener, the answer listener, the resume and their utils are `FollowUpModule`'s (D192): it reads the global connectors (`TicketTrackersService`, `CodeHostsService`), imports `RunsModule` and `WorkModule`, and lives apart from `WorkModule` because the runs depend on it. The loops' share of the tickets' table is `FollowedTicketRepository`, in the tickets' family ([delivery](delivery.md)): the organizations with work, one `GROUP BY` each, the selections, the sync's writes on the ticket as it read it, the review cursor, and the open tickets with a branch of a repository on its code host (`openWithBranches`, what `list_pull_requests` joins by branch, D136); the `where` of each loop is stated once, in `prisma-ticket.queries.ts`.

## Pull request sync

[`pull-request-sync.service.ts`](../apps/api/src/work/pull-request-sync/pull-request-sync.service.ts), the watch's first step (`syncRepository`), on what the watch's walk read ([`pull-request-walk.service.ts`](../apps/api/src/work/pull-request-sync/pull-request-walk.service.ts), D192). The walk reads each ticket's code host through the `CodeHost` port, the adapter `CodeHostsService.of(codeHost)` gives for the key its project saved (`projects.code_host`, [providers](providers.md)); it never names a vendor. Every read is with the credential of the ticket's owner (D31, [connectors](connectors.md#whose-credential-reads)), and **a member's open pull requests are read once per code host a tick**, for both steps: the tickets are grouped by owner (`OwnerUtils.byOwner`), then by code host and repository (`RepositoryGroupsUtils.byCodeHost`: `(codeHost, repo)`, so one owner/repo on two code hosts is two repositories, and a ticket on none is in no group). For each member and code host the walk calls `CodeHost.listOpenPullRequestsOf(owner, repos)` once — GitHub answers it in one query, Bitbucket one repository after the other ([providers](providers.md#the-codehost-port)) —, then hands each repository's open pull requests out of that read (`RepositoryGroupsUtils.pullRequestsOf`, which throws the repository's own failure) to the watch, as a `WalkedRepository` `{ owner, host, repo, open, tickets }`: the sync, then the review listener. A ticket's own pull request and head commit are read with its owner's.

```mermaid
sequenceDiagram
    autonumber
    participant S as PullRequestWalkService (the watch's walk)
    participant G as OwnerUtils, RepositoryGroupsUtils
    participant F as VendorFailureUtils
    participant H as CodeHost (CodeHostsService.of(codeHost))
    S->>G: byOwner(tickets of the organization)
    loop each member
        S->>G: byCodeHost(their tickets): code host → repositories → tickets
        loop each code host of theirs, isolated
            S->>F: isolate(the member's code host)
            S->>H: listOpenPullRequestsOf(owner, their repositories there)
            H-->>S: { repo, pullRequests, failure } per repository
            Note over S,H: no credential, expired, unreachable, 401: thrown, the tick ends in silence; a rate limit: this code host skipped, logged
            loop each repository, isolated
                S->>G: pullRequestsOf(reads, repo)
                G-->>S: its open pull requests, or its failure thrown (logged "pull-request-watch: <repo>: …")
                Note over S: the WalkedRepository to the sync, then to the review listener
                loop each ticket, isolated
                    S->>H: listPullRequestsOfBranch, getPullRequest, fullCommitHash (sync); listComments (review listener)
                end
            end
        end
    end
```

Then each ticket's pull request is **found** (the `finders` table, by the ticket's status), and what it **does** is decided by `PullRequestMatchUtils.outcomeOf` ([`pull-request-match.utils.ts`](../apps/api/src/work/pull-request-sync/utils/pull-request-match.utils.ts)) and carried out by the `outcomes` table:

| Ticket | Found among the open ones | Else asked for alone |
| --- | --- | --- |
| `pushed` | the pull request of its **lifecycle** (`ofLifecycle`): of its `branch`, an open one before any other — so that a ticket read alone before it leaves the Builder (`refresh`) is read as the next tick would —, then the newest, one the code host does not date last; an open one whenever it was created, a merged or closed one only when created since its `claimedAt` (D136) | `CodeHost.listPullRequestsOfBranch(owner, { repo, branch })` — the branch's pull requests in **any state**, newest first, one page — and the one of its lifecycle there. A pull request opened and merged between two ticks is found so |
| `pr_open` | its own, by `pullRequestId` (`ofId`) | `CodeHost.getPullRequest`; none without a `pullRequestId` |

**The lifecycle.** A branch name comes back (`fix/PAY-1`) when a ticket is claimed again, with the merged pull request of the lifecycle before: only a merged or closed pull request created since the ticket's `claimedAt` — the claim that created it, or the one that took it again closed ([delivery](delivery.md)) — is its. **An open one is its whenever it was created** (D136): a ticket started on an existing branch whose pull request was already open takes it, and a ticket cancelled from the Builder and started again finds its pull request still open; the lifecycle before is never open, its pull request merged or closed. A pull request whose creation the code host does not give is taken.

| Outcome | When | Does |
| --- | --- | --- |
| `opened` | open (`OPEN_PULL_REQUEST_STATE`, `'open'`), the ticket `pushed` (`OPEN_PULL_REQUEST_OUTCOMES`) | `FollowedTicketRepository.recordPullRequest`: `pr_open` with the pull request's id; `HumanActionsService.pullRequestOpened` (the "open the PR" item that the closure of Phase B of [`resolver/core.md`](../apps/api/prompts/resolver/core.md) adds, done); its head commit followed |
| `followed` | open, the ticket `pr_open` | its head commit followed (below) |
| `closed` | `merged` → `merged`, `closed` → `declined` (`CLOSED_PULL_REQUEST_STATES`, over `PullRequestState`, the domain's words each adapter translates its own into: Bitbucket's `DECLINED` and `SUPERSEDED` are `closed`, GitHub's `CLOSED`) | `recordPullRequest` with that status and the pull request's id — a `pushed` ticket whose pull request opened and closed between two ticks gets its id too; logged `KEY: PR #N merged\|declined` |
| `ignored` | open, the ticket in a status `OPEN_PULL_REQUEST_OUTCOMES` does not name. Every `PullRequestState` is one of the three, and an adapter refuses a state it cannot translate (Bitbucket's and GitHub's validators) | nothing |

**Its writes are conditioned on the ticket as the tick read it** (`SyncedTicketRef`: its id, its `claimedAt`, its status): `recordPullRequest` is one `updateMany` whose `where` holds all three, `setHeadCommit` the id, the `claimedAt` and not a cancelled ticket. A ticket claimed again meanwhile (a new `claimedAt`), cancelled from the Builder (`KEPT_STATUSES`) or moved on by its resolver between the read and the write is left as it is, and nothing is announced.

**When something fails** ([`vendor-failure.utils.ts`](../apps/api/src/connectors/utils/vendor-failure.utils.ts), the watch's: its walk and both steps). Each code host of a member, each repository and each ticket within it runs in `VendorFailureUtils.isolate`:
- a failure of the code host as a whole — no credential, an expired one, the API not reachable (a `CodeHostError` with no status: `BitbucketError`, `GitHubError`, `GitLabError`), the credential refused (`401`) — ends the organization's share of the tick **in silence** (`VendorFailureUtils.causeOf` answers no cause): every repository would meet it, and the Connectors page says why;
- any other failure is about that code host's read, that repository or that ticket alone — GitHub's or GitLab's rate limit (`429`), a `403` or `404` on a repository, an answer that does not parse, a write that fails: it is logged as a warning, `pull-request-watch: <code host>: <cause>`, `pull-request-watch: <repo>: <cause>`, `pull-request-sync: <KEY>: <cause>` or `review-listener: <KEY>: <cause>`, and the watch goes on with the others.

**The head commit** (`followHead`, for a PR found open, by the `opened` and `followed` outcomes). A code host may give the head of the source branch abbreviated (`PullRequest.headCommit`; Bitbucket does, GitHub gives it whole). When that abbreviation no longer prefixes the stored `Ticket.headCommit` (`PullRequestMatchUtils.movedHeadsOf`), the sync asks for the full hash (`CodeHost.fullCommitHash`) and writes it with `FollowedTicketRepository.setHeadCommit`: a conditional update that matches only when the commit moved, and announces **HeadCommitChanged** through the outbox. An unchanged head costs no call. The CI builds of a ticket are found by this full hash ([CONTEXT.md](../CONTEXT.md#delivery), Head commit).

Each status the sync writes is announced as **TicketStatusChanged** through the outbox ([domain-events](domain-events.md)), in the transaction of the write. These are the **PullRequestOpened / Merged / Declined** state changes of [Domain events](../CONTEXT.md#domain-events). The next reader sees them, including the plan implementation loop, which starts the tickets a merge unblocks ([plan-publishing-and-implementation](plan-publishing-and-implementation.md)).

The resolvers do the same in the first two steps of their Phase A (`list_pull_requests`, then `get_pull_request` for a pull request no longer open) through the workflow tools. The sync exists so that merges are seen when no resolver runs on the repository.

**One ticket, now** (`PullRequestSyncService.refresh(tenant, { projectId, key })`): the same finding and outcome for one ticket out of the tick, asked by the Builder before a ticket leaves it ([builder](builder.md)), so that a merge the tick has not seen yet is recorded first. It reads **only that ticket's pull request** — its branch's (`pushed`) or its own by id (`pr_open`), never the repository's open ones, which a large repository pages through — and the ticket is the one of its key in the organization (`FollowedTicketRepository.toSyncOfKey`, D61). A ticket the sync does not follow (no `codeHostRepo`, another status) reads nothing. **A failure is thrown**: the caller decides — the Builder refuses the cancel (`PULL_REQUEST_NOT_CHECKED`) rather than go on as if nothing were merged.

## Build sync

[`build-sync.service.ts`](../apps/api/src/work/builds/build-sync.service.ts), every minute (`BUILD_SYNC_MS`, [`builds.constants.ts`](../apps/api/src/work/builds/builds.constants.ts)): "a red or green build shows on the Builder within a minute, at one CI call per open pull request".

- **What it follows.** One organization at a time (`BuildRepository.tenantsFollowed`, then `TenantLoopUtils.each`), `BuildRepository.followed(tenant)` returns its `pr_open` tickets with a head commit, of every project with a git remote, enabled or not.
- **Which providers.** Each `CiProvider` of `CI_PROVIDERS` ([providers](providers.md)) is asked for each owner's tickets, with that owner's connector (D31): when `isConfigured(owner)`, `buildsOf(owner, { commit: headCommit, repositoryUrl: remoteUrl })` for each of them. An owner with no credential or URL of the provider is not asked; one whose provider fails leaves the other owners' tickets synced. GitHub Actions is asked with the **GitHub** card's token, for the tickets whose remote is on github.com only, GitLab CI with the **GitLab** card's, for those on gitlab.com only ([providers](providers.md#ciprovider-buildkiteclient-githubactionsclient-and-gitlabpipelinesclient)).
- **What it stores.** `BuildRepository.record` upserts each build, keyed by `(provider, externalId)`, in one transaction through the outbox. It folds the commit's builds before and after (`BuildStateUtils.foldHead`). Only the newest build of each pipeline of a provider counts (`latestOf`): the highest `number`, which a rebuild raises, among the builds that were not cancelled — a cancelled build says nothing about the code — or the newest cancelled one when every build of the pipeline was. Of those: none is `waiting`, any failed or cancelled is `failed`, any running is `running`, all passed is `passed` (`BuildStateUtils.fold`). A red build followed by a green rebuild is `passed`; the red builds a fix of the build reads (`failedOf`) are the newest ones too. When the folded state moved, it announces **BuildChanged** (`ticketId`, `projectId`, `commit`, `state`, subject the ticket's key; [domain-events](domain-events.md)).
- **Failure.** The tick is guarded by `running`, and one `try/catch` logs `build-sync: <cause>`; an organization whose share fails logs `build-sync: <organization id>: <cause>` and the others go on. A provider that fails on a ticket is logged as a warning (`build-sync: <connector key>: <key>: <message>`), and that ticket is left until the next tick while the owner's others are read (a repository the token does not read is one ticket's failure); a failure that would refuse them all — the credential refused (the provider's `refusedStatuses`) or the rate limit reached (429, `BUILD_SYNC_RATE_LIMITED`) — ends that owner's tick for that provider (`BuildSyncFailureUtils.isolate` runs each ticket's share, `syncTicket`, and throws on what `endsTick` says ends it, as `VendorFailureUtils.isolate` does for the pull request sync); the other owners and providers go on.

The builds are in `builds` ([persistence](persistence.md)) and are deleted with their ticket. A build of an older head commit stays, and is no longer folded.

## Review listener

[`review-listener.service.ts`](../apps/api/src/follow-up/review-listener.service.ts), the watch's second step (`listenToRepository`, D192), on the repository the walk read for the sync, with the pure rules in `ReviewCommentsUtils` ([`review-comments.utils.ts`](../apps/api/src/follow-up/utils/review-comments.utils.ts)).

1. **The tickets it listens to** (`ReviewCommentsUtils.listenedOf`): of the repository's, those `pr_open` (`PULL_REQUEST_OPEN`) whose project is enabled, present on its member's machine and has a resolver configuration with `followComments: true` — what each record says (`FollowedTicket.projectEnabled`, `projectPresent`, `commentsFollowed`) —, each with its pull request among the open ones the walk read. A ticket whose PR is not among them is skipped: the PR is merged or declined, and the sync handles it. A ticket that fails alone is logged (`review-listener: <KEY>: <cause>`) and skipped; a failure of the code host as a whole ends the organization's share of the tick in silence, as in the sync (`VendorFailureUtils`).
2. **The owner's account ids** (`ownAccountIds(owner, host)`), read with their credential (D31): `CodeHost.currentAccountIds(owner)` reads the ids of that owner's token account (on Bitbucket the `user` endpoint: uuid and account id; on GitHub the viewer: its `databaseId` and its login): their comments are replies, not reviews. The reading is cached in memory per member and code host (`<memberId>:<connectorKey>`) for one hour (`ACCOUNT_TTL_MS`, `TtlCacheUtils.keptOnSuccess`: a tick's tickets of one owner share it), **only once it succeeded**: it is read once for a repository with a ticket listened to, and a reading that failed answers an empty list and is asked again by the next such repository.
3. For each ticket with an open PR (`listenTo`), by the code host's **cursors**: a comment's cursor is opaque to the service, written by the adapter (`PullRequestComment.cursor`), and only the adapter orders them (`CodeHost.newestCursor`):
   - `after = host.newestCursor([lastCommentSeen, reviewCommentCursor])`: the newest comment already handled, by the resolver or by a session started for it. A value the adapter cannot read as a cursor (`-`, text, null) counts as none; null when none is left.
   - `CodeHost.listComments(owner, { repo, id, after })`: the comments after it that are neither deleted nor resolved, oldest first. On Bitbucket this sends the query `id > <the cursor's id>` and drops deleted and resolved comments; on GitHub one query reads the three kinds of comments — the conversation's, the reviews' text, the inline ones of the review threads — and keeps those after the cursor, by time then id, none minimized nor of a resolved thread ([providers](providers.md#githubclient)).
   - `ReviewCommentsUtils.newestOf(host, comments)`: the newest comment's cursor (`host.newestCursor`), none when nothing is new — then nothing more is done.
   - `ReviewCommentsUtils.toReview({ comments, developerIds })` is the subset whose author ids match none of `developerIds`, the member's own: the token's account plus the PR author's `authorIds`; `outcomeOf` names it `reviews` or `replies`, and the `outcomes` table acts.
   - `reviews`: `RunQueueService.enqueueFollowUp(ticket, 'schedule')`, then it logs "KEY: N new comments on PR #M, review session queued". It always answers a session (D60): the follow-up already queued of the ticket, if any, takes the comments — it reads them when it starts — and otherwise a new one waits, even while the resolver works on another ticket of the project.
   - Then `TicketQueriesService.setReviewCommentCursor` (one `update` by id): `review_comment_cursor: newest`. This is also done for `replies`, every new comment the member's: they count as handled and start nothing.

```mermaid
sequenceDiagram
    autonumber
    participant W as PullRequestWatchService (its walk)
    participant L as ReviewListenerService
    participant T as TicketQueriesService
    participant H as CodeHost (the project's, by code_host)
    participant U as ReviewCommentsUtils
    participant Q as RunQueueService
    W->>L: listenToRepository({ owner, host, repo, open, tickets }), after the sync
    L->>U: listenedOf(tickets, open): pr_open, the project enabled, present, following comments; the PR open
    loop each ticket listened to, isolated
        L->>H: currentAccountIds(owner), kept per member and code host once read
        L->>H: newestCursor([lastCommentSeen, reviewCommentCursor])
        H-->>L: after (null: every comment)
        L->>H: listComments(owner, { repo, id, after })
        H-->>L: comments, oldest first, each with its cursor
        L->>U: newestOf(host, comments)
        alt none
            Note over L: nothing new: stop
        else some
            L->>U: toReview({ comments, developerIds }), then outcomeOf
            opt reviews: one is not the member's
                L->>Q: enqueueFollowUp(ticket, 'schedule')
            end
            L->>T: setReviewCommentCursor(ticket, newest)
        end
    end
```

So a batch of comments starts at most one review session, and comments arriving while it waits join it. `review_comment_cursor` is written once a session is queued, or once there is nothing to review. The resolver itself moves `lastCommentSeen` through `update_ticket`, to the `cursor` of the newest comment it evaluated (Phase A of the prompt, its last step of the evaluation; [workflow-mcp](workflow-mcp.md)).

## Answer listener

[`answer-listener.service.ts`](../apps/api/src/follow-up/answer-listener.service.ts), with the pure rule in `TicketAnswersUtils` ([`ticket-answers.utils.ts`](../apps/api/src/follow-up/utils/ticket-answers.utils.ts)). It reads the comments through the `TicketTracker` port ([providers](providers.md)), and never names the tracker.

For each selected ticket, one at a time:
1. `sessions` (`ticketSessionsSelect`: status, `queuedAt`, `finishedAt`) are the runs linked by `runs_tickets` plus the runs whose `followUpTicketId` is this ticket. If one is queued or running (`TicketSessionsUtils.hasActiveSession`, [delivery](delivery.md)), the ticket is skipped.
2. `since = TicketAnswersUtils.sinceOf(ticket)`, by the ticket's status (`sinceByStatus`, a row for every status the selection may hold — the `needs_human` row is kept though D159 selects none):
   - `needs_human`, which the selection no longer holds (D159): its `waitingSince` — when it was last set `needs_human`, recorded by the write that set it (`TicketWaitingUtils`, [delivery](delivery.md)) — moved past the end of every session **queued after** that moment. `updatedAt` stands in for a null;
   - `pr_open` (D82): the end of its last session, whenever it was queued (`TicketSessionsUtils.lastEndedOf`), its `updatedAt` when none ended. `waitingSince` is not read: a resolver writing `pr_open` again in the middle of a session would move it to that moment, and the comments it wrote after would start another session.
3. The ticket comes with its project's name and Tickets connector, read in the query of the tickets (`WaitingTicket.trackerSite`, D192); `TicketTrackersService.siteOf` gives its tracker and site (from that connector; a project without one is refused `NO_TICKET_TRACKER`, one whose connector has no site URL `TICKET_SITE_NOT_SET`, each logged as a warning for that ticket), and `tracker.latestComments(ticket.owner, { key, siteUrl })` reads the newest comments — for Jira the 20 newest (`JIRA_LATEST_COMMENTS`), with the connector of the site — as `TrackerComment` `{ id, created, fromIntegration }`. `answersAfter` keeps those not `fromIntegration` (an automation, a bot: Jira's `app` account type) and `created` strictly after `since`. Both timestamps are compared as instants, so the Jira offset (`+0200`) is honoured.
4. If there are some (`TicketAnswersUtils.outcomeOf`: `answered`, by the `outcomes` table): `enqueueFollowUp(ticket, 'schedule')` — the follow-up already queued of the ticket, if any, reads them when it starts (D60): a review, or a fix of the build when its head build is red — and it logs "KEY: written on its tracker, followed up by resolver N", N being the slot of the queued run.

The author is not used, on purpose. The comment on `TicketAnswersUtils` says: "The resolvers comment with the human's own account, so the author cannot tell them apart: what counts is the time." On a `pr_open` ticket the session that ends — a review the listener queued, or one a new pull request comment did — read the ticket's comments since the previous session started (`trackerSince`, below), so its end is where the listener starts again; the next session reads from its start, so a comment written while it worked, which it may not have seen, is read then.

## Starting a follow-up session

`RunQueueService.enqueueFollowUp` ([`run-queue.service.ts`](../apps/api/src/runs/queue/run-queue.service.ts), owned by [runs](runs.md)):
1. It reads the resolver actor of the ticket's owner (`actorOf('resolver', owner)`); the slot is the ticket's, whatever the member's resolver count (D58: a slot turned off waits, [delivery](delivery.md#the-rules)).
2. It creates a run with `followUpTicketId` set, the owner and the given trigger (`RunLifecycleRepository.queueFollowUp`), then dispatches. Nothing is read first and it never answers `null` (D60): **one follow-up waits per ticket**, held by the partial unique index `runs_one_queued_follow_up_per_ticket` (on `review_ticket_id`, queued rows only; [persistence](persistence.md)). On that collision the repository answers the ticket's queued follow-up (`queuedFollowUpOf`), which reads what is new when it starts; if that one started between the two statements, it creates again — a follow-up running lets another of its ticket wait —, up to `QUEUE_FOLLOW_UP_ATTEMPTS` (3, [`runs.constants.ts`](../apps/api/src/runs/runs.constants.ts)) times in all; a collision past them is the caller's error.
3. Each ticket queues its own: two tickets of one resolver on one project each have a follow-up waiting, and the dispatch runs a member's resolver one session at a time (`busySlots`, the slot key, [runs](runs.md#dispatch)). The index `runs_one_active_per_slot_key` still leaves follow-up runs out (`review_ticket_id IS NULL`).

The listeners pass `schedule`; **Resume** passes `manual`.

When the run is prepared, the `ticketSources` table of `RunPlannerService` ([`run-planner.service.ts`](../apps/api/src/runs/planning/run-planner.service.ts)) reads the follow-up ticket the run's select joins, **as it is then**. After a planned ticket, the follow-up is what `FOLLOW_UP_BY_STATUS` ([`work.constants.ts`](../apps/api/src/work/work.constants.ts)) makes it — the one rule Resume and the dashboard read too (`TicketSessionsUtils.followUpKindOf`) — and `followUpTargets` builds it:
- `in_progress`, or `needs_human` with no head build `failed` → `{ source: 'resume' }`;
- any other status with a head build `failed`, `needs_human` included (else nothing could fix a red build while the ticket waits for a human) → `{ source: 'fix_build' }`, with the red builds of the head commit (`BuildStateUtils.failedOf`);
- any other → `{ source: 'review' }`.

Before that, a follow-up ticket merged, declined or cancelled meanwhile drops the session (`ProjectTargetRulesUtils.ticketBlockerOf`, below).

`TicketSelectionUtils` ([`ticket-selection.utils.ts`](../apps/api/src/runs/planning/utils/ticket-selection.utils.ts)) turns that into the ticket selection of the prompt's Phase B (`{{ticketSelection}}`):
- a review session follows the pull request's comments in Phase A, then reads the ticket's comments on the tracker written since the previous session on it started (`trackerSince` of `PlannableFollowUpTicket`: the start — its queueing, if it never started — of the session that ended last among its follow-ups and its claims, `RunMapper.trackerSinceOf` over `TicketSessionsUtils.lastEndedOf`; all of them with none, D82) and evaluates them as review comments, with Phase A's worktree update and evaluation even when the pull request has none (but the last comment seen, which is the pull request's), then skips the rest of Phase B, so it takes no new ticket;
- a resumption skips the claim, reads the ticket on the tracker, its notes, and through `get_state` the answers to the questions it last asked (`answers`, D159) and the items still waiting, then goes on from the rules of Phase B, or asks again with `ask_questions` and writes nothing on the tracker;
- a fix of the build reads the ticket's comments on the tracker the same way, then the failed builds with the CI's MCP tools, fixes and pushes to the same branch, or adds a human action when the failure is not the change's; a ticket it found `needs_human` it sets back to `pr_open` once its fix is pushed, when nothing it asked is still open.

## Resume by hand

[`follow-up.controller.ts`](../apps/api/src/follow-up/follow-up.controller.ts), [`follow-up.service.ts`](../apps/api/src/follow-up/follow-up.service.ts). This is the **TicketAnswered** event started by the human. The button is in [delivery](delivery.md). The ticket is read in the organization of the member who resumes it (`findSessions(tenant, id)`): another organization's answers `404 TICKET_NOT_FOUND`.

**An open pull request is resumable too: a red build is Fix the build, any other is Read the comments** (CONTEXT.md, "A red build makes the ticket resumable" and "Read the comments is Resume on an open pull request").
- **What can be resumed, and as what.** `RESUMABLE_BY_STATUS` ([`work.constants.ts`](../apps/api/src/work/work.constants.ts)) says which statuses: `needs_human`, `in_progress` and `pr_open`, never the others. What Resume starts is the follow-up of the ticket (`FOLLOW_UP_BY_STATUS`, `FollowUpKind` of [`work.types.ts`](../apps/api/src/work/work.types.ts)), by its status and the folded state of its head commit's builds (`TicketSessions.headBuild`, from `BuildStateUtils.foldHead`):
  - `in_progress`: `resume`, always;
  - `needs_human`: `fix_build` when the head build is `failed`, else `resume` (`WAITING_FOLLOW_UP_BY_BUILD`);
  - `pr_open`: `fix_build` when the head build is `failed`, else `review` (`FOLLOW_UP_BY_BUILD`).
- **Where it shows.** `TicketSessionsUtils.resumeAsOf` reads both, and answers `null` while a session is queued or running on the ticket, for every view that offers Resume: `TicketView.resumeAs` on the Work page, `deliveryTicket.resumeAs` on the Builder's list and a Builder ticket, `tracked.resumeAs` on the tickets of the projects. `FollowUpRulesUtils` reads `resumableStatus` (`RESUMABLE_BY_STATUS`) for the refusal.
- **What the session does.** The run planner decides it again when it prepares the session, by the same rule ([runs](runs.md), ticket selection): a **fix of the build** on a red build, a **review session** on any other open pull request. That review reads every comment after the ticket's last comment seen, **the member's own included**: Phase A of the prompt takes a comment of the PR author that answers no human action as the member's own review. This is the way to have the resolver follow comments the review listener does not start a session for — those of the member, who opens the PR (the prompt's closure of Phase B) and is often its first reviewer.

`FollowUpService.resume` reads the ticket with every session on it (`TicketQueriesService.findSessions`), asks `FollowUpRulesUtils.resumeRefusal` ([`follow-up-rules.utils.ts`](../apps/api/src/follow-up/utils/follow-up-rules.utils.ts)), a rule table whose first rule that does not hold is the refusal, then queues. Before the table, the ticket must be found and the member's (`OwnershipUtils.refusalOf`). The refusals are classes of [`follow-up.errors.ts`](../apps/api/src/follow-up/follow-up.errors.ts) (`TicketNotResumable`, `TicketSessionActive`), of [`work.errors.ts`](../apps/api/src/work/work.errors.ts) (`TicketNotFound`, `TicketNotYours`), and of [`projects.errors.ts`](../apps/api/src/projects/projects.errors.ts) for the disabled project; each answers `{ code, message }`, and is given to `assertFound` or `assertAffected` as a function, `() => new X()`, built only when it is thrown (D122).

| Route | What it does | Body | Answers | Refusals, in order |
| --- | --- | --- | --- | --- |
| `POST /api/tickets/:id/resume` | Queues a follow-up session (`trigger: manual`) on the resolver that holds the ticket: a resumption, a fix of the build or a review, as above | — | `{ runId }` (`ResumeResult`) | `404 TICKET_NOT_FOUND` "Ticket `<id>` not found" · `403 TICKET_NOT_YOURS` (only its owner resumes it; the session runs as them, `OwnershipUtils.refusalOf`, [tenancy](tenancy.md#whose-work-it-is)) · `400 TICKET_NOT_RESUMABLE` "`<key>` is `<status>`: only a ticket waiting for a human, left in progress, or with an open pull request, can be resumed" · `400 RESOLVERS_NEED_ENABLED_PROJECT` "Enable `<project>` on the Projects page first: the resolvers work only on enabled projects" · `409 TICKET_SESSION_ACTIVE` "`<key>` already has a session queued or running" (all claim-linked and follow-up runs; a Resume and a listener at the same instant both pass this read, and the index makes them one session) |
| `POST /api/human-actions/:id/answers` (D159) | Keeps a stopped session's answers and queues the ticket's follow-up (`trigger: manual`), [above](#answers-on-work-and-failed-sessions-d159) | `answerQuestionsBodySchema` | `{ runId }` (`ResumeResult`) | the answers' own, in [delivery](delivery.md#the-api) |

It does not look at **Follow comments**: a manual resume works when the listeners are off.

## Answers on Work and failed sessions (D159)

**A resolver's session that stops asks its member, not the ticket** (D159). Its questions are a human action of theirs ([delivery](delivery.md#a-session-that-stops)); this node owns what the answers and a failure start.

**The answers resume the ticket at once**. `POST /api/human-actions/:id/answers` ([`follow-up.controller.ts`](../apps/api/src/follow-up/follow-up.controller.ts), body `answerQuestionsBodySchema` through `ZodValidationPipe`): `FollowUpService.answer` asks `SessionStopsService.answer` — the refusals in order, the answers written and the item done, [delivery](delivery.md#the-api) —, which answers the ticket with its sessions, then `resumeOn(ticket)`: `RunQueueService.enqueueFollowUp` on the slot that holds it, trigger `manual`, answering `{ runId }` (`ResumeResult`). **Resume** ends in the same `resumeOn`. The answer is refused while a session runs on the ticket (`SESSION_STILL_RUNNING`), so the session it queues is a new one, prepared as what `FOLLOW_UP_BY_STATUS` makes the ticket then — a resumption of a `needs_human` ticket, or a fix of its build when its head build is red —, which reads the answers through `get_state` ([workflow-mcp](workflow-mcp.md)). Resume's rule table (`FollowUpRulesUtils`) is not asked: the answers' own table holds the ticket waiting and no session on it.

**A failed resolver session asks its member**. `SessionFailureListener` ([`session-failure-listener.service.ts`](../apps/api/src/follow-up/session-failure-listener.service.ts)) registers on `RunEventsService.onFinished` at its module's start (`OnModuleInit`), a table by the event's `actorType` (`ended`: the resolver's, nothing for the triage, the planner and the publisher). A resolver's session that `failed`, with a project and a `failureKind` ([runs](runs.md#runfinished)), becomes `SessionStopsService.failed` — which asks its member for every kind but `cancelled` and `interrupted` —, its slot the event's, its error the event's, and from the run's view (`RunsService.get`) the tickets it worked on and the one it followed up, else the planned ticket it was started for. Which one the human action is on is the stops' rule (`FailedTicketUtils.keyOf`, [delivery](delivery.md#a-session-that-stops)): a session works on several, one after the other, and the run's tickets have no order. A failure of the listener is logged, "Run <id>: its member was not told why it failed: …", and the dispatch goes on (`RunEventsService` keeps it too). Only `RunFinished` of the dispatch is heard: a run interrupted at a Runner's hello, or cancelled while queued, is not told ([runs](runs.md#gotchas)), and asks nothing either way.

```mermaid
sequenceDiagram
    autonumber
    participant D as RunDispatchService
    participant E as RunEventsService
    participant L as SessionFailureListener
    participant RS as RunsService
    participant S as SessionStopsService
    participant C as FollowUpController
    participant F as FollowUpService
    participant Q as RunQueueService
    D->>E: emitFinished(RunFinished: status, failureKind, slot)
    E->>L: resolver failed, with a project and a kind
    L->>RS: get(owner, runId): ticketKeys, followUpTicketKey, targetTicketKey
    L->>S: failed(owner, project, slot, run, ticket key, kind, error)
    Note over S: FAILURE_ASKS_ITS_MEMBER: not cancelled, not interrupted
    C->>F: answer(member, id, body)
    F->>S: answer: refusals, answers written, item done
    S-->>F: the ticket and its sessions
    F->>Q: resumeOn: enqueueFollowUp(ticket, manual)
    Q-->>C: { runId }
```

## What goes to the dashboard

- **Ticket status**: the Builder ticket's Steps follow it ([builder](builder.md)); Work's **Your tickets** shows where each Builder ticket is, and its row's menu reads the resolvers' ticket's own status when it opens ([delivery](delivery.md)).
- **The follow-up session**, queued or running: on Work, the row of its resolver's slot among the **Agents** ("ACME-139 · queued", "ACME-139 · 12m 0s"), linked to the session; on the Builder ticket's page once it runs, as the resolve Step's attempt. What the session does is `TicketSessionsUtils.followUpKindOf` of the ticket now, the rule the run planner prepares it by. `TicketView.followUpRun` still says it; no page reads it. In the sessions table it reads "follows up KEY" (`RunView.followUpTicketKey`). In the run log its target note reads "answers the review of KEY", "fixes the build of KEY" or "resumes KEY".
- **What the review session hands the member**. The verdicts stay in the run log. Through `add_human_action` the resolver adds one item per comment that needs the member's decision (Phase A's evaluation: "PR #N · comment #M by AUTHOR (file:line): … You need to decide: …, with its recommendation"), and **one item per pull request**: "PR #N · review of K comments", then a line each for the comments fixed in SHA, those that do not apply (why), those waiting for a decision, and a reply ready to paste, one answer per comment. A comment it does not fix is never an item of its own: 41 of 43 such items were NOT CONFIRMED or UNCLEAR, and asked nothing of the member. The items appear under **Needs you** on Work, the first line of each its title, the reply ready to paste copied by **Copy the message**.
- **A resolver's session that stopped or failed** (D159): its human action under **Needs you**, its questions answered there with **Answer and resume**, its failure with **Fix it** and **Resume** ([delivery](delivery.md#a-session-that-stops)); the run's page says why it stopped ([runs](runs.md#the-run-page)).
- **Resume**, while the ticket's `resumeAs` is not `null`: on the Builder ticket's ask card, or at the foot of its page while nothing asks and its pull request waits on its reviewers ([builder](builder.md), `useResumeTicket` of the tickets barrel, typed by `ResumeResult` of the contract), named by what it starts: **Resume**, **Fix the build** on a red build, **Read the comments** on an open pull request, and the toast "A resolver session on KEY is queued"; or the refusal under the button.

## The code host stays read-only

The rule holds for every code host: Bitbucket's, GitHub's and GitLab's.

This is the decision "What the resolver cannot answer goes to the dashboard only" ([Decisions](../CONTEXT.md#decisions)). How the code holds it:
- [`bitbucket.client.ts`](../apps/api/src/providers/atlassian/code-host/bitbucket.client.ts) only issues `GET` requests: `listRepositories`, `getRepository`, `listOpenPullRequests` (and `listOpenPullRequestsOf`, through it), `listPullRequestsOfBranch`, `getPullRequest`, `fullCommitHash`, `listComments`, `currentAccountIds`, `checkAccess`.
- [`github.client.ts`](../apps/api/src/providers/github/code-host/github.client.ts) only posts GraphQL queries, never a mutation, with a token whose permissions are read-only ([providers](providers.md#the-read-only-rule)).
- [`gitlab.client.ts`](../apps/api/src/providers/gitlab/code-host/gitlab.client.ts) only issues `GET` requests, through `GitLabApiUtils.get`, with a fine-grained token whose permissions are read-only.
- The workflow tools expose only those reads to the resolvers ([workflow-mcp](workflow-mcp.md)).
- The resolver prompt says "You cannot write on {{codeHostName}}, so the reviewer does not hear from you" (Phase A's evaluation), and asks the human to open the PR (the closure of Phase B).
- The human's own comments on the PR start nothing by themselves: they are the member's comments in `ReviewCommentsUtils.toReview`. The next review session reads them (Phase A): one a reviewer's comment starts, or one the member asks for with **Read the comments**.

## Gotchas

- **An open pull request of a ticket's branch is its, whoever opened it** (D136): the branch is the one a human chose at Start or the service named, one open ticket's in the organization (`tickets_one_open_per_branch`), so the sync takes its open pull request without asking who opened it or when. A pull request someone else opened from that branch on purpose is taken too: choosing the branch at Start is choosing its pull request.
- **A build is the ticket's only when its pipeline's repository is the project's remote.** Buildkite answers every build of the organization on the commit, and its adapter keeps those whose pipeline builds the project's repository ([providers](providers.md#ciprovider-buildkiteclient-githubactionsclient-and-gitlabpipelinesclient)). A pipeline whose remote the comparison does not read as the project's gives no build and no log line: the CI Step stays `waiting`, and nothing offers **Fix the build** — which is why the comparison reads a host's SSH endpoint (a pipeline declared on `ssh.bitbucket.org`) as the host.
- **A Builder CI Step moves only on a `BuildChanged`.** A Step left `failed` by a fold that kept a commit red after a green rebuild stays `failed` until the ticket's next build. The folded state is computed at every read, so the Work page, **Resume** and the follow-up sessions are right at once; the Builder's CI Step moves only on a `BuildChanged`, which comes with the next build that changes the folded state.
- **A `pr_open` ticket whose PR the code host no longer knows stays `pr_open`.** A PR deleted on Bitbucket, or a `pullRequestId` written wrong (by a resolver's `update_ticket`, or by a PATCH), answers `404` to `getPullRequest`: the sync logs `pull-request-sync: KEY: Bitbucket answered 404 …` at every tick and goes on with the others. Nothing changes the ticket until a human corrects its PR id or deletes it — a status is not guessed from a missing PR.
- **A `403` or `404` is an item's failure, a `401` the credential's.** A token refused on one repository's workspace (`403`) skips that repository with a warning at every tick; a `401` ends the tick in silence, like no credential.
- **A `pushed` ticket with no open pull request asks for its branch at every tick** (`listPullRequestsOfBranch`, one call per such ticket every 2 minutes, one page of 10): a pushed branch whose pull request nobody opens costs a call a tick until it is. The resolver's Phase A still sees only open PRs (`list_pull_requests`).
- **The lifecycle is told apart by two clocks.** `claimedAt` is this service's, a pull request's creation the code host's: a pull request opened within the skew of the two, right after a claim, could be taken for the lifecycle before. The resolver works between the claim and its push, so the gap is minutes in practice.
- **A `needs_human` ticket with an open PR is followed by no loop** (D159). Its merge or a new review comment is not seen until it goes back to `pr_open`, nor a comment on its tracker: its questions are answered on Work, whose answer resumes it.
- **A comment on the tracker written while a session works on a `pr_open` ticket starts nothing by itself.** It is older than that session's end, where the listener starts again; the session may not have read it. The next session reads it (its `trackerSince` is that session's start), whatever queues it: a new comment, **Read the comments**. The overlap costs a re-read: a comment that session did read is evaluated again, and found applied.
- **A slow tick costs a whole interval.** A tick still running when the next one fires makes that one skip: a watch or answer tick of 2 min 10 s means the next check starts 4 minutes after the previous one.
- **A slow review delays the merges read after it in the same tick.** The watch runs its two steps repository after repository (D192): the comments of one repository's pull requests are read before the next repository is synced. It is less than an interval; the merges of the repositories read first are not delayed.
- **A code host failing as a whole in one step ends the other's too.** The watch's two steps share the organization's share of the tick: a `CodeHostError` with no status or a `401` met by the review listener — a comment read that times out — ends it in silence, and the repositories, code hosts and members read after it are neither synced nor listened to until the next tick. Before the watch, the sync and the review listener failed apart (D192).
- **The sync follows disabled and absent projects**, unlike the review listener and the answer listener: the watch reads them all in one query, and the review listener's rule leaves them out.
- **A member's account the token may not read is asked again at every repository.** The cache keeps only a reading that succeeded: a token that may not read its account is asked once per repository with a ticket listened to, at every tick, and only the PR author counts as the member — a comment by the member on a PR they did not author then starts a review session.
- **The listeners ignore whether the member's resolvers are on.** They read `followComments` (default `true`) and the run planner checks `project.enabled`; a follow-up queued for a resolver its owner turned off waits for it (D58, D72), its ticket held there.
- **Cancelling the resumption an answer queued leaves the ticket `needs_human`, its item done.** The answers stay, and `get_state` gives them to the next session: **Resume** starts it. Answering again is refused `HUMAN_ACTION_ANSWERED`.
- **A comment on the tracker of a `needs_human` ticket resumes nothing** (D159). A colleague who answers the resolver there instead of on Work is read by the resumption's session (it reads the ticket on the tracker), once the member's answer or **Resume** starts one.
- **A failed resolver session is told by the dispatch's `RunFinished` only.** A run marked interrupted at its Runner's hello, or ended before it started, asks nothing. A failed run always carries a kind — `other` when its Runner sent none (`RunOutcomeUtils.failureKindOf`, [runs](runs.md#runfinished)).
- **The kind of a follow-up session is decided when it is prepared, not when it is queued.** A ticket that moves from `pr_open` to `needs_human` while its review session waits becomes a resumption. A ticket merged or declined while its session waits drops it: `ProjectTargetRulesUtils.ticketBlockerOf` cancels it with "`<KEY>` was `<status>` meanwhile: nothing left to follow up" (merged, declined or cancelled), instead of a review of a closed pull request that would push to a branch that is gone.
- **A follow-up of a ticket on a resolver turned off is queued on it, and waits** (D58): until its member raises their resolvers, it shows "Resolver 3 of <name> is off", and the next review or answer of that ticket joins it rather than queue beside it (one waits per ticket, D60).
- **Pagination is capped.** Bitbucket's adapter (`BitbucketClient`) reads at most 10 pages (`BITBUCKET_MAX_PAGES`): 500 open PRs, and 1,000 comments after the cursor. GitHub's reads one page: the 100 most recently updated open PRs of a repository, and the newest 100 comments of each kind ([providers](providers.md#gotchas)). GitLab's reads at most 5 pages of 100 (`GITLAB_MAX_PAGES`): 500 open merge requests of a project, and 500 discussions of a merge request, read whole at each check since GitLab cannot filter them. A ticket whose PR is beyond them is treated as not open by the review listener.
- **One member's code host without a credential ends the organization's share of the tick.** The watch reads member by member, then code host by code host: a member whose GitHub token is missing, expired or refused ends the tick of their organization in silence there: the members and code hosts after them in the tick are not read, at every tick until the Connectors page is put right — and a member may have two code hosts, so two credentials to meet one. A rate limit does not: it skips that member's code host, logged.
- **GitHub's rate limit is shared by every read of the token.** The watch spends about 3.6% of GitHub's 5,000 an hour for a member with 5 open pull requests (one batch of the open pull requests a tick, then the comments of each followed one, every 2 minutes); a search of the import, the base branch picker of a project's form and the resolvers' `list_pull_request_comments` spend the same budget. Reached, it is said with the time to try again, and nothing is marked on the credential.
- **A bare comment id is still a cursor.** `review_comment_cursor` and a resolver's `lastCommentSeen` may hold a bare comment id: Bitbucket's adapter reads a bare numeric id as a cursor (`BitbucketCursorUtils.commentIdOf`), so no review is lost nor started twice. The first new comment replaces it with a cursor.
- **Bitbucket's cursor is `<created_on>|<id>`, ordered by the id alone.** Bitbucket's ids grow; the creation time is carried, never compared. GitHub's cursor has the same shape and is ordered by its time, then its id — its three kinds of comments have three spaces of ids. GitLab's is `<created_at>|<id>` ordered by the id alone, as Bitbucket's: its notes have one space of ids; a note GitLab writes itself — a commit added, an approval — is never a comment, so it starts no review. Only an adapter's `newestCursor` compares two: the service never reads one.
- **The listeners' sessions use trigger `schedule`.** The sessions table shows them as "Automatic". A manual resume shows "Manual".

## Against the standards

**Restated rules**
- **The project whose comments are followed is stated twice** — in SQL, for the answer listener (`WAITING_FOR_ANSWERS`: enabled, present, a resolver's configuration following comments), and in `ReviewCommentsUtils.listenedOf`, for the review listener, on the record the watch's query answers (D192) → the answer listener's tickets read with the same record and filtered by the same rule, or one predicate both are built from.
- `OPEN_THE_PR` names the prefix once in the code, but [`resolver/core.md`](../apps/api/prompts/resolver/core.md) (the closure of Phase B) writes the words itself → a prompt variable filled from the constant.

**Reads that fetch what no reader of theirs needs**
- `ticketSessionsSelect` joins the project's Tickets connector, which only the answer listener reads (`WaitingTicket.trackerSite`), for every reader of a ticket's sessions (Resume's `findSessions`, the Builder's); `followedSelect` joins the project's configurations, which only the review listener reads, for the Builder's `refresh` too (D192) → a select of the answer listener's own and of the watch's own, once the tickets' selects are written without spreads ([delivery](delivery.md#against-the-standards)).

## Tests

The util specs build the util they test with `new`; the watch's spec builds it whole with `new` — its walk, the sync and the review listener —, over stand-ins of `FollowedTicketRepository` and `TicketQueriesService`, a `CodeHost` (given through a real `CodeHostsService`) and the queue that only answer what each test states — Bitbucket's own client among the code hosts, its `fetch` stubbed and its failures in its strategy's words (D196), so that its cursors decide which comments are new —, counts the code host's reads of the open pull requests (one per member and code host a tick, D192) and spies on `Logger.prototype.warn`. The isolation audit ticks the watch once over two members' and a stranger's tickets, one merged and one reviewed each ([security](security.md)); the end-to-end spec reads, from the fake code hosts, that each one's open pull requests were never read twice within a tick ([testing](testing.md)).

What the specs of other nodes prove of the follow-up:
- [`delivery-events.spec.ts`](../apps/api/test/integration/delivery-events.spec.ts), on a migrated PostgreSQL database: a ticket a sync read, merged and claimed again before the sync writes, keeps its new lifecycle — the sync's status and head commit write nothing and announce nothing; the same head commit recorded twice is announced once; builds read again unchanged announce nothing, red ones announce `failed`, and a green rebuild of the same pipeline announces `passed`.
- [`run-planner.spec.ts`](../apps/api/test/runs/run-planner.spec.ts) and [`ticket-selection.spec.ts`](../apps/api/test/runs/ticket-selection.spec.ts): the moment a follow-up reads its tracker from — the start of the session that ended last on its ticket (D82) — reaches the review's and the fix of the build's text, and all of the comments with none.
- [`session-stops.spec.ts`](../apps/api/test/integration/session-stops.spec.ts) (D159, [delivery](delivery.md#tests)): the answers over `POST /api/human-actions/:id/answers`, refused while the session that asked runs, then kept and one `manual` follow-up queued; `SessionFailureListener` over the events of failed resolver sessions — `harness_missing` asks its member, `interrupted`, a cancel and a success do not, and a session that worked on two tickets asks on the one it left in progress. The answer listener's isolation case ([`loops.isolation.spec.ts`](../apps/api/test/isolation/loops.isolation.spec.ts), [tenancy](tenancy.md)) seeds `pr_open` tickets (D159).
- [`builder-start.spec.ts`](../apps/api/test/integration/builder-start.spec.ts), **Read the comments**, over the real tickets on a migrated PostgreSQL database: a ticket whose pull request is open, with no build and no session, is offered `resumeAs: 'review'` and its owner's Resume queues a `manual` follow-up of it; with a follow-up queued on it, it is offered nothing and refused `TICKET_SESSION_ACTIVE`. Seen failing with `pr_open` resumable on a red build only.
- Bitbucket's cursors themselves are [providers](providers.md)' (`bitbucket-cursor.spec.ts`).

Not tested:
- the three loops themselves: the selection filters (`followComments`, enabled, present — but the answer listener's statuses, below), the `pushed` → `pr_open` branch match, the `CLOSED_PULL_REQUEST_STATES` mapping, the closure of "open the PR" items, the skipped overlapping tick;
- the active-session skip and the `updatedAt` fallback of the answer listener;
- the error paths of the answer listener, and the build sync loop;
- `FollowUpRulesUtils`, a pure rule table, and the refusals of `POST /api/tickets/:id/resume` but `TICKET_NOT_YOURS` and `TICKET_SESSION_ACTIVE` (run by [`builder-start.spec.ts`](../apps/api/test/integration/builder-start.spec.ts), above);
- the refusal `TICKET_SESSION_ACTIVE` against a listener tick at the same instant (the queue's side of it is: three asks at once are one row, in `follow-ups.spec.ts`).

End to end, [`session-stops.spec.ts`](../e2e/tests/session-stops.spec.ts): a stopped session's questions answered on Work, the answers kept and one follow-up queued ([delivery](delivery.md#tests)). On the dashboard, the Builder's tests cover **Resume**, **Fix the build** and **Read the comments** on the ask card and at the foot of the page, and their toast ([builder](builder.md)); Work's, the follow-up session queued on its slot's row among the Agents ([delivery](delivery.md)). End to end, [`follow-up.spec.ts`](../e2e/tests/follow-up.spec.ts) reads one tick's moves on Work's Your tickets, the row's menu and the Builder's list of the done, [`github-actions.spec.ts`](../e2e/tests/github-actions.spec.ts) a red build's **Fix the build** on the Builder ticket's ask card, its toast, and its session waiting for a Runner, [`buildkite.spec.ts`](../e2e/tests/buildkite.spec.ts) the same for a red Buildkite build whose pipeline declares its repository on its host's SSH endpoint, and [`builder-ticket.spec.ts`](../e2e/tests/builder-ticket.spec.ts) **Read the comments** at the foot of the page of a ticket whose pull request waits on its reviewers, its toast, and the button gone once the session is queued.

The choice between review and resume when the session is prepared is tested only as prompt text, in [`ticket-selection.spec.ts`](../apps/api/test/runs/ticket-selection.spec.ts) (`TicketSelectionUtils`, [runs](runs.md)).

Every spec, what it proves and its describes: [generated/pull-request-follow-up.md](generated/pull-request-follow-up.md#tests).
