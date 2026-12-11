import type { ActorType } from '../actors/actors.types';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type {
  ActivePromptVersionRecord,
  DraftChange,
  DraftWrite,
  NewCustomPrompt,
  NewPromptVersion,
  PromptDraftState,
  PromptLibraryFacts,
  PromptText,
} from './custom-prompts.interface';
import type { DraftSavedView, PromptVersionView, PromptView } from './custom-prompts.types';

// A member's Custom prompts, their drafts, their versions and their active ones: read and written by
// their member only — the `where` of every statement names them. An open prompt is one not archived:
// only an open prompt changes; an archived one is still read, with its versions.
export abstract class CustomPromptRepository {
  // The member's open prompts and their active versions: two statements, however many.
  abstract library(owner: OwnerRef): Promise<PromptLibraryFacts>;

  // The member's prompt, archived or not; null when none of theirs has the id.
  abstract find(owner: OwnerRef, id: string): Promise<PromptView | null>;

  // The prompt and its draft, in one statement: its id.
  abstract create(owner: OwnerRef, prompt: NewCustomPrompt): Promise<string>;

  // How many it renamed: none when no open prompt of the member's has the id.
  abstract rename(owner: OwnerRef, id: string, name: string): Promise<number>;

  // The draft written if it is still as its editor read it, in one statement: its new instant; null
  // when it matched nothing — changed since, or no open prompt of the member's.
  abstract saveDraft(owner: OwnerRef, change: DraftChange): Promise<DraftSavedView | null>;

  // Whether the member has an open prompt of the id: what a refusal says.
  abstract isOpen(owner: OwnerRef, id: string): Promise<boolean>;

  // The draft of an open prompt of the member's, with its actor and its instant.
  abstract draftOf(owner: OwnerRef, id: string): Promise<PromptDraftState | null>;

  // The draft set to a text at an instant (a restore): run in the transaction of the version it
  // restores.
  abstract setDraft(owner: OwnerRef, id: string, write: DraftWrite): Promise<void>;

  // A version of a prompt of the member's, archived or not, by its number.
  abstract version(owner: OwnerRef, id: string, number: number): Promise<PromptVersionView | null>;

  // The text of a version of an open prompt of the member's, by its number: what a restore copies.
  abstract versionTextOf(owner: OwnerRef, id: string, number: number): Promise<PromptText | null>;

  // The text of one of the member's versions of the actor, by its id: what a new prompt starts from.
  abstract versionTextById(
    owner: OwnerRef,
    actorType: ActorType,
    versionId: string,
  ): Promise<string | null>;

  // The version, numbered after its prompt's last: inside the caller's transaction, whose conflict
  // with another adding one at once runs it again (prompt_versions_prompt_id_number_key).
  abstract addVersion(owner: OwnerRef, version: NewPromptVersion): Promise<PromptVersionView>;

  // How many it archived — none when no open prompt of the member's has the id —, or null when the
  // prompt holds the active version (custom_prompts_archived_not_active).
  abstract archive(owner: OwnerRef, id: string, at: Date): Promise<number | null>;

  // The member's active version of the actor set, in one statement whoever sets it at once (the key
  // (member_id, actor_type)): 1, or 0 when the version is not one of theirs of the actor
  // (active_prompt_versions_version_id_member_id_actor_type_fkey) or its prompt is archived
  // (active_prompt_versions_not_archived).
  abstract activate(owner: OwnerRef, actorType: ActorType, versionId: string): Promise<number>;

  // Back to the default: the member's active version of the actor cleared, if any. No version goes.
  abstract deactivate(owner: OwnerRef, actorType: ActorType): Promise<void>;

  // The version the member's sessions of the actor run; null: the Default prompt.
  abstract activeVersionOf(
    owner: OwnerRef,
    actorType: ActorType,
  ): Promise<ActivePromptVersionRecord | null>;
}
