import { Injectable } from '@nestjs/common';
import { ACTOR_NAMES, WORKFLOW_TOOLS } from '../../actors/actor-definitions.constants';
import { UnknownPlaceholders } from '../custom-prompts.errors';
import {
  PROMPT_BLOCK_COPY_SUFFIX,
  PROMPT_BLOCK_NAME_MAX_LENGTH,
} from '../prompt-blocks/prompt-blocks.constants';
import {
  BlockRestatesTheCore,
  BuiltinBlockReadOnly,
  PromptBlockNotFound,
} from '../prompt-blocks/prompt-blocks.errors';
import type { BlockContent } from '../prompt-blocks/prompt-blocks.interface';
import { CustomPromptRulesUtils } from './custom-prompt-rules.utils';

// What refuses a block of the library, built-in or custom, in this order: a placeholder none of its
// actors' sessions fills (UnknownPlaceholders) — it may name any its actors fill between them, since
// the member inserts it into one actor's prompt, whose version is checked again —; then the name of a
// workflow MCP tool its actors are given (BlockRestatesTheCore): a block never restates the Core
// instructions. And the name of a copy.
@Injectable()
export class PromptBlockRulesUtils {
  constructor(private readonly prompts: CustomPromptRulesUtils) {}

  // The first refusal of the block; null when it may be saved.
  refusalOf(block: BlockContent): UnknownPlaceholders | BlockRestatesTheCore | null {
    return this.placeholdersRefusalOf(block) ?? this.coreRefusalOf(block);
  }

  // The placeholders of the text, in the order they first appear, that none of the actors fills.
  unknownOf(block: BlockContent): string[] {
    return block.actors
      .map((actorType) => this.prompts.unknownOf(actorType, block.text))
      .reduce((unknownToAll, unknown) => unknownToAll.filter((name) => unknown.includes(name)));
  }

  // The workflow MCP tools of the actors the text names, each once, as a word of its own: `get_plan`
  // is not named by `get_plan_for_publish`.
  toolsNamedIn(block: BlockContent): string[] {
    const tools = new Set(block.actors.flatMap((actorType) => WORKFLOW_TOOLS[actorType]));
    return Array.from(tools).filter((tool) => new RegExp(`\\b${tool}\\b`).test(block.text));
  }

  // A change or a deletion of the member's that matched none of their blocks: a built-in block's id is
  // read-only on their routes; any other is none of theirs.
  whyNotChanged(id: string, builtin: boolean): BuiltinBlockReadOnly | PromptBlockNotFound {
    return builtin ? new BuiltinBlockReadOnly(id) : new PromptBlockNotFound(id);
  }

  // A copy's name: its source's, cut so that the suffix fits in a name.
  copyNameOf(name: string): string {
    return `${name.slice(0, PROMPT_BLOCK_NAME_MAX_LENGTH - PROMPT_BLOCK_COPY_SUFFIX.length).trimEnd()}${PROMPT_BLOCK_COPY_SUFFIX}`;
  }

  private placeholdersRefusalOf(block: BlockContent): UnknownPlaceholders | null {
    const unknown = this.unknownOf(block);
    return unknown.length > 0
      ? new UnknownPlaceholders(
          block.actors.map((actorType) => ACTOR_NAMES[actorType]).join(' or the '),
          unknown,
        )
      : null;
  }

  private coreRefusalOf(block: BlockContent): BlockRestatesTheCore | null {
    const tools = this.toolsNamedIn(block);
    return tools.length > 0 ? new BlockRestatesTheCore(tools) : null;
  }
}
