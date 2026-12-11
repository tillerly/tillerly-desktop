import type { ActorType } from '../actors/actors.types';
import type { PromptPart, PromptSummary, ActiveVersionView } from './custom-prompts.types';

// The version a member's sessions of an actor run (CustomPromptsService.activeVersionOf).
export interface ActivePromptVersionRecord {
  versionId: string;
  text: string;
}

// The two parts of an actor's prompt, composed into its Effective prompt (EffectivePromptUtils).
export interface PromptParts {
  core: string;
  instructions: string;
}

// What an Effective prompt is made of (EffectivePromptUtils.effectiveOf): the actor's Core
// instructions and Default instructions as the files hold them now, and its member's active version.
export interface EffectivePromptInput {
  core: PromptRevisionRecord;
  defaultInstructions: PromptRevisionRecord;
  // None: the Default instructions run.
  version: ActivePromptVersionRecord | null;
}

// A session's Effective prompt, and what of it a run records: the version that ran — null for
// the Default instructions —, and the revisions of the parts of the code it ran.
export interface EffectivePrompt {
  text: string;
  versionId: string | null;
  coreRevision: string;
  // Null when a version ran.
  defaultInstructionsRevision: string | null;
}

// One text a part of a Default prompt has had, by its hash (prompt_revisions).
export interface PromptRevisionRecord {
  // The sha256 of the text, in hexadecimal (DefaultPromptsUtils.revisionOf).
  hash: string;
  actorType: ActorType;
  part: PromptPart;
  text: string;
}

// Revisions to record as the columns of `prompt_revisions`, one list per column, each revision at the
// same index in every list: what INSERT … SELECT FROM UNNEST writes. first_seen_at is the database's.
export interface PromptRevisionColumns {
  hashes: string[];
  actorTypes: ActorType[];
  parts: PromptPart[];
  texts: string[];
}

// A Custom prompt to create, with its draft's first text.
export interface NewCustomPrompt {
  actorType: ActorType;
  name: string;
  text: string;
  originRevision: string | null;
}

// What a new prompt's draft starts from, once its source is read.
export interface PromptStart {
  text: string;
  originRevision: string | null;
}

// A text a version is made of, with the actor whose placeholders it must name: a draft's, or an
// earlier version's.
export interface PromptText {
  actorType: ActorType;
  text: string;
}

// A version to add to a prompt: the next number is the repository's.
export interface NewPromptVersion {
  promptId: string;
  actorType: ActorType;
  text: string;
  description: string | null;
}

// A draft's text and the instant it is written at (ISO): never the instant it had, so that a save
// from that read is refused (CustomPromptRulesUtils.draftInstantAfter).
export interface DraftWrite {
  text: string;
  updatedAt: string;
}

// A draft to save, if it is still as its editor read it.
export interface DraftChange {
  promptId: string;
  write: DraftWrite;
  expectedUpdatedAt: string;
}

// A draft of an open prompt, with its actor and when it last changed (ISO).
export interface PromptDraftState extends PromptText {
  updatedAt: string;
}

// A prompt of the library, with its actor, as the repository reads it.
export interface PromptSummaryRecord {
  actorType: ActorType;
  summary: PromptSummary;
}

// An active version, with its actor.
export interface ActiveVersionRecord {
  actorType: ActorType;
  active: ActiveVersionView;
}

// What the library is built from: the member's open prompts and their active versions.
export interface PromptLibraryFacts {
  prompts: PromptSummaryRecord[];
  active: ActiveVersionRecord[];
}
