import { ConflictError, NotFoundError, RejectedError } from '../common/domain-error';
import { DRAFT_CHANGED, PROMPT_IS_ACTIVE, UNKNOWN_PLACEHOLDERS } from './custom-prompts.constants';

// A version names a placeholder its actor's sessions never fill: it would reach the agent as written,
// or block every session. The names are its payload, and its message names them too — the message the
// dashboard shows, since the refusal carries names (http-edge).
export class UnknownPlaceholders extends RejectedError {
  readonly code = UNKNOWN_PLACEHOLDERS;

  constructor(
    actorName: string,
    readonly placeholders: readonly string[],
  ) {
    super(
      `These placeholders are not filled for the ${actorName}: ${placeholders.map((name) => `{{${name}}}`).join(', ')}`,
    );
  }
}

// None of the member's Custom prompts has the id — or, for a change, none still in their library.
export class PromptNotFound extends NotFoundError {
  readonly code = 'PROMPT_NOT_FOUND';

  constructor(id: string) {
    super(`You have no Custom prompt ${id}.`);
  }
}

// None of the member's versions answers: the number of a prompt's, or the id of one to start from or
// to activate — of the actor named, of a prompt still in their library.
export class VersionNotFound extends NotFoundError {
  readonly code = 'VERSION_NOT_FOUND';

  constructor(version: string) {
    super(`You have no version ${version} here.`);
  }
}

// The draft changed since its editor read it — in another tab, say: saved, it would lose that change.
export class DraftChanged extends ConflictError {
  readonly code = DRAFT_CHANGED;

  constructor(id: string) {
    super(`The draft of Custom prompt ${id} changed since you opened it: open it again.`);
  }
}

// A prompt holding the active version is archived: its sessions would run a prompt the library no
// longer shows. Back to the default, or another version activated, first.
export class PromptIsActive extends ConflictError {
  readonly code = PROMPT_IS_ACTIVE;

  constructor(id: string) {
    super(
      `Custom prompt ${id} holds the active version: go back to the default, or activate another, before archiving it.`,
    );
  }
}

// No Default prompt's part ever had this revision.
export class PromptRevisionNotFound extends NotFoundError {
  readonly code = 'PROMPT_REVISION_NOT_FOUND';

  constructor(hash: string) {
    super(`No Default prompt had the revision ${hash}.`);
  }
}
