import { Injectable } from '@nestjs/common';
import type { PlanTicketType } from '../../../plans/plans.types';
import { CiProvidersService } from '../../../connectors/ci/ci-providers.service';
import { NO_EXTRAS } from '../planning.constants';
import type { SessionTools } from '../planning.interface';
import type { FailedBuild } from '../../runs.interface';
import type { TargetTicket } from '../../runs.types';

const NO_TICKET =
  'No ticket is waiting for this repository: the human starts the tickets of the resolvers from the Builder. Skip Phase B and go to "Before you terminate".';

// What a resolver session tells its agent about its ticket, by where the ticket comes from.
@Injectable()
export class TicketSelectionUtils {
  constructor(private readonly ciProviders: CiProvidersService) {}

  // The resolver prompt's {{ticketSelection}}: its step of the ticket and its assignment.
  selectionFor(target: TargetTicket | null): string {
    return target ? this.selectionOf(target) : NO_TICKET;
  }

  // The connectors and allowed tools a session needs beyond its actor's, for its ticket.
  extrasFor(target: TargetTicket | null): SessionTools {
    return target ? this.extrasOf(target) : NO_EXTRAS;
  }

  // What the log and the dashboard say the session is for.
  noteOf(target: TargetTicket | null): string | null {
    return target ? this.noteOfTarget(target) : null;
  }

  // A fix of the build reads its red builds' logs: through their CI providers' vendor MCP servers for
  // GitHub and GitLab, and through the workflow server's own tools over REST for Buildkite
  // (D163). Either way, that session — and no other — waits for the build's CI connector to be
  // connected.
  private extrasOf(target: TargetTicket): SessionTools {
    switch (target.source) {
      case 'fix_build':
        return this.ciToolsOf(target.builds);
      case 'plan':
      case 'review':
      case 'resume':
        return NO_EXTRAS;
      default: {
        const exhaustive: never = target;
        return exhaustive;
      }
    }
  }

  private ciToolsOf(builds: readonly FailedBuild[]): SessionTools {
    const providers = builds.map((build) => build.provider);
    const mcps = this.ciProviders.mcpsOf(providers);
    return {
      connectorKeys: this.ciProviders.connectorsOf(providers),
      grants: mcps.map((mcp) => ({ server: mcp.connectorKey, tools: Array.from(mcp.tools) })),
    };
  }

  private selectionOf(target: TargetTicket): string {
    switch (target.source) {
      case 'resume':
        return [
          `This session resumes ${target.key}: you hold it, and you left it \`${target.status}\`${target.status === 'needs_human' ? ', waiting for a human' : ''}. The human answered your questions on the dashboard, or asked you to try again. Skip the ticket search, the claim and the assignment.`,
          `    Read the ticket on the ticket tracker, its notes, and with \`get_state\` the human's answers to the questions you last asked on it (\`answers\`) and the items that still wait for them. If you can now complete it, set it to \`in_progress\` and go on with B2, with a clean worktree in B3${target.branch ? ` made from its pushed branch \`${target.branch}\`` : ''}. If you still cannot, call \`ask_questions\` again with what is still missing, write nothing on the ticket tracker, and go to "Before you terminate".`,
        ].join('\n');
      case 'review':
        return [
          `This session was started for the review comments on ${target.pullRequestId ? `PR #${target.pullRequestId} of ` : ''}${target.key}: new ones from a reviewer, on the pull request or on its ticket, or the member asked you to read them. You followed the pull request's in Phase A.`,
          `    ${this.trackerCommentsOf(target)}`,
          `    Then skip the rest of Phase B and go to "Before you terminate".`,
        ].join('\n');
      case 'fix_build':
        return [
          `This session fixes the CI build of ${target.pullRequestId ? `PR #${target.pullRequestId} of ` : ''}${target.key}: the build of its head commit is red. You hold the ticket and followed its review comments in Phase A. Skip the ticket search, the claim and the assignment.`,
          `    ${this.trackerCommentsOf(target)}`,
          `    The failed builds: ${target.builds.map((build) => `${build.pipeline} (${build.webUrl})`).join(', ') || 'none recorded'}. In a clean worktree on the pull request's branch (\`open_worktree\`), find why the build fails: read the build and the logs of its failed jobs — where this server reads the CI's logs over REST, with \`list_ci_jobs\` then \`read_ci_log\` (the build's link, then a failed job's id); where the CI exposes its own log tools, with those; the build's link names its run; ask for the logs' content, never a link to download them, which the sandbox cannot reach —, and reproduce the failing step with the repository's own commands. Fix it, run the checks, commit and push to the same branch with \`push_branch\`: the pull request takes the commit, and the build runs again. If the failure is not caused by this change (a flaky test, the CI itself), change no code: add a human action that says so, with the build's link. If the ticket is \`needs_human\` (\`get_state\`), the build is fixed first and its question may be about it: once your fix is pushed, set it back to \`pr_open\` when nothing it asked is still open, else keep it \`needs_human\`. Then go to "Before you terminate".`,
        ].join('\n');
      case 'plan':
        return this.implementing(
          `${target.key}, ticket T${target.position} of the plan "${target.planTitle}"`,
          target.type,
        );
      default: {
        const exhaustive: never = target;
        return exhaustive;
      }
    }
  }

  // What an open pull request's ticket says on its tracker (D82): the member and the team write
  // their requests and decisions there too, and the answer listener queues the session for them.
  private trackerCommentsOf({
    key,
    trackerSince,
  }: Extract<TargetTicket, { trackerSince: Date | null }>): string {
    const since = trackerSince
      ? `written after ${trackerSince.toISOString()}, when the previous session on it started`
      : 'all of them: no session on it ended yet';
    return `Read the comments of ${key} on the ticket tracker, ${since}, except those of an integration (an automation, a bot). Evaluate each as a review comment, with steps A4 and A5.1 to A5.6 even when the pull request has no new comment (A5.7 is for the pull request's comments only: a tracker comment is never its last comment seen): one that answers a human action you added is that answer; a request or a decision of the member is theirs to make, so apply it when it is unambiguous and in scope. Write nothing on the ticket tracker about them: they count in the human action of the pull request's review (A5.6).`;
  }

  private noteOfTarget(target: TargetTicket): string {
    switch (target.source) {
      case 'review':
        return `answers the review of ${target.key}`;
      case 'fix_build':
        return `fixes the build of ${target.key}`;
      case 'resume':
        return `resumes ${target.key}`;
      case 'plan':
        return `implements ${target.key}`;
      default: {
        const exhaustive: never = target;
        return exhaustive;
      }
    }
  }

  private implementing(origin: string, type: PlanTicketType): string {
    return [
      `This session implements ${origin}: skip the ticket search.`,
      `    Claim it with \`claim_ticket\`. If another resolver holds it, go to "Before you terminate". It is a ${type}: read its description, its acceptance criteria and its links on the ticket tracker.`,
    ].join('\n');
  }
}
