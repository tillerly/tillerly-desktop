import { Injectable } from '@nestjs/common';
import type { PlanMessageRole } from '../../../plans/plans.types';
import { NO_DOCUMENTATION_PAGE } from '../planning.constants';
import type { PlannerEpic } from '../planning.types';
import type {
  PlannerMessage,
  PlannerRepository,
  PlannerTurnPrompt,
  PlannerVariablesInput,
  PromptTemplate,
} from '../planning.interface';
import type { PlannerTurn } from '../../runs.interface';
import type { RenderedPrompt } from '@tillerly/runner/protocol/runs/runs.interface';
import { PromptRendererUtils } from '../../utils/prompt-renderer.utils';

const SPEAKERS: Record<PlanMessageRole, string> = {
  user: 'Human',
  agent: 'Planner',
  system: 'Dashboard',
};

// A new message as the turn reads it: the human's as written, the dashboard's notice named so.
const NEW_MESSAGE: Record<PlanMessageRole, (content: string) => string> = {
  user: (content) => content,
  agent: (content) => content,
  system: (content) => `**${SPEAKERS.system}:** ${content}`,
};

// The planner's prompt of a turn — the new messages alone when its conversation is resumed, else
// the instructions then the conversation so far —, its repositories block (each repository with
// its pages) and its epic's sentence; and what a turn records of its prompt (`turnPromptOf`).
@Injectable()
export class PlannerPromptUtils {
  constructor(private readonly renderer: PromptRendererUtils) {}

  // The prompt of a planner turn. When the harness resumes the conversation, the new messages are
  // enough — after the plan's repositories as they are now when the dashboard told of a change of
  // them. Otherwise the instructions come first, then the conversation so far, if any.
  build({
    template,
    variables,
    transcript,
    pending,
    resuming,
  }: PlannerVariablesInput): RenderedPrompt {
    const message = pending.map((entry) => NEW_MESSAGE[entry.role](entry.content)).join('\n\n');
    if (resuming) {
      return { text: `${this.repositoriesNowOf(pending, variables)}${message}`, missing: [] };
    }
    const instructions = this.renderer.render({ template, variables });
    const history =
      transcript.length === 0
        ? ''
        : `\n\n## The conversation so far\n\nThe session restarted: this is what you and the human said. Call get_plan before answering.\n\n${transcript
            .map((entry) => `**${SPEAKERS[entry.role]}:** ${entry.content}`)
            .join('\n\n')}`;
    return {
      text: `${instructions.text}${history}\n\n## The human says\n\n${message}`,
      missing: instructions.missing,
    };
  }

  // What a planner turn records of its prompt. A turn with no conversation to resume starts one, with
  // its template — its owner's active version now; one that resumes it sends only the new messages, so
  // it ran the prompt its conversation started with — the version and revisions its first turn
  // recorded, whatever was activated since.
  turnPromptOf(
    { id, harnessSessionId, conversationPrompt }: PlannerTurn,
    template: PromptTemplate,
  ): PlannerTurnPrompt {
    const starts = !harnessSessionId;
    return {
      prompt: starts ? template.prompt : conversationPrompt,
      planConversation: { planId: id, starts },
    };
  }

  // A notice of the dashboard says the plan's repositories changed: the resumed turn reads them as
  // they are now, the folders of those added readable from it. Nothing otherwise.
  private repositoriesNowOf(
    pending: readonly PlannerMessage[],
    { repositories }: PlannerVariablesInput['variables'],
  ): string {
    const told = pending.some((entry) => entry.role === 'system');
    return told ? `## The plan's repositories now\n\n${repositories}\n\n## New messages\n\n` : '';
  }

  // What the planner is told of its plan's epic (CONTEXT.md, Epic, optional): one it reads first, a
  // new one created at publish, or none.
  epicSentenceOf({ epicKey, createEpic }: PlannerEpic): string {
    const withoutKey = createEpic
      ? 'A new epic is created for this plan when it is published.'
      : 'This plan has no epic: its tickets are published without one.';
    return epicKey
      ? `The tickets of this plan belong to the epic ${epicKey}: read it before your first question.`
      : withoutKey;
  }

  // One line per repository: where it is, its code host repository, its ticket project, and the
  // pages of its Documentation.
  repositoriesBlock(repositories: PlannerRepository[]): string {
    return repositories
      .map(
        (repository) =>
          `- \`${repository.name}\` at \`${repository.path}\` (code host repository ${repository.codeHostRepo ?? 'none'}, ticket project ${repository.ticketProjectKey ?? 'not set'}, ADRs' index ${repository.adrLocation ?? NO_DOCUMENTATION_PAGE}, domain model ${repository.domainLocation ?? NO_DOCUMENTATION_PAGE})`,
      )
      .join('\n');
  }
}
