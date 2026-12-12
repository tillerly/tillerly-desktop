import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  CreatePromptBody,
  PromptSource,
  PromptSourceKind,
  RenamePromptBody,
  PromptSummary,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import {
  createPromptBodySchema,
  renamePromptBodySchema,
} from '@tillerly/contracts/custom-prompts/custom-prompts.validators';
import { LAST_SEGMENT, parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import { i18n } from '@/lib/i18n/i18n';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';
import type { SegmentedOption } from '@tillerly/ui/molecules/Segmented';
import type { PromptsKey } from './library';

// The forms of New prompt and Rename: what a new prompt may start from, the options the dialog
// offers, and what each sends, accepted by the contract's own schemas first.
//
// The inputs, named after the fields of the body they fill.
export const NAME_FIELD = 'name';
export const VERSION_FIELD = 'versionId';

// What a new prompt starts from, in the order the dialog offers them.
export const SOURCE_KINDS: readonly PromptSourceKind[] = ['blank', 'default', 'version'];

const SOURCE_WORD: Record<PromptSourceKind, PromptsKey> = {
  blank: 'newPrompt.sources.blank',
  default: 'newPrompt.sources.default',
  version: 'newPrompt.sources.version',
};

// A version is offered once one of the actor's prompts has one.
export const sourceOptionsOf = (withVersions: boolean): SegmentedOption[] =>
  SOURCE_KINDS.map((kind) => ({
    value: kind,
    label: i18n.t(`prompts:${SOURCE_WORD[kind]}`),
    disabled: kind === 'version' && !withVersions,
  }));

// The member's prompts a new one may start from: those with a version.
export const versionedPromptsOf = (prompts: readonly PromptSummary[]): PromptSummary[] =>
  prompts.filter((prompt) => prompt.latestVersion !== null);

// The kind a dialog opens on, as the menu chose it: a version, only when there is one.
export const startKindOf = (chosen: PromptSourceKind, withVersions: boolean): PromptSourceKind =>
  chosen === 'version' && !withVersions ? 'blank' : chosen;

// A prompt's versions among the options, newest first: none while the prompt is read, its group
// filled once it is.
export const versionOptionsOf = (prompt: PromptView | undefined): PromptVersionSummary[] =>
  prompt === undefined ? [] : prompt.versions.slice().reverse();

// What a version reads as among the options: its prompt and its number.
export const versionOptionOf = (name: string, number: number): string =>
  i18n.t('prompts:newPrompt.versionOption', { name, number });

// The source of each kind: only a version names one, the one chosen ('' when none is).
const SOURCE_OF: Record<PromptSourceKind, (versionId: string) => PromptSource> = {
  blank: () => ({ kind: 'blank' }),
  default: () => ({ kind: 'default' }),
  version: (versionId) => ({ kind: 'version', versionId }),
};

export const sourceOf = (kind: PromptSourceKind, versionId: string): PromptSource =>
  SOURCE_OF[kind](versionId);

export const NEW_PROMPT_ISSUES = {
  [NAME_FIELD]: { key: 'prompts:newPrompt.invalidName' },
  [VERSION_FIELD]: { key: 'prompts:newPrompt.invalidVersion' },
} satisfies FieldIssues;

// The fields of New prompt the schema may refuse.
export type NewPromptField = keyof typeof NEW_PROMPT_ISSUES;

export const RENAME_ISSUES = {
  [NAME_FIELD]: { key: 'prompts:rename.invalid' },
} satisfies FieldIssues;

// The hint under Rename's field, tied to it by its id.
export const renameHintIdOf = (promptId: string): string => `rename-${promptId}-hint`;

// What Rename's field is described by: its own hint, then what its field adds — the refusal, while
// the schema refuses the name.
export const renameDescribedByOf = (hintId: string, describedBy: string | undefined): string =>
  [hintId, describedBy].filter((id) => id !== undefined).join(' ');

// A new prompt of the actor: its name, and what its draft starts from. A nested field (the version
// of `from`) is named by its last segment.
export const parseNewPrompt = (
  actorType: ActorType,
  name: string,
  from: PromptSource,
): FormResult<CreatePromptBody> =>
  parseWith(createPromptBodySchema, { actorType, name, from }, LAST_SEGMENT);

export const parseRename = (name: string): FormResult<RenamePromptBody> =>
  parseWith(renamePromptBodySchema, { name });
