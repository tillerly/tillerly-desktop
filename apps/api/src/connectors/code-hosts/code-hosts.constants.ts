import type { CodeHostChoiceState } from './code-hosts.types';
import type { CodeHostLocation } from './code-hosts.interface';

// Every code host the service reads, each one a `CodeHost` adapter.
export const CODE_HOSTS = Symbol('CODE_HOSTS');

// A repository's path on a code host that names it by its owner and its name (GitHub's, Bitbucket's
// workspace and repository): two segments, no more (D164).
export const OWNER_AND_NAME_PATH = /^[^/\s]+\/[^/\s]+$/;

// The repositories of a code host read at once, for an import.
export const CODE_HOST_REPOSITORY_PAGE = 50;

// The branches of a repository read at once, as a project's base branch is chosen (D120).
export const CODE_HOST_BRANCH_PAGE = 50;

// Where a remote no code host declares is: on none.
export const NO_CODE_HOST: CodeHostLocation = { codeHost: null, codeHostRepo: null };

// The states an import opens on by itself (D229): a code host whose last test passed or never ran,
// before one whose test failed — which stays offered, its refusal read once chosen.
export const OPENS_AN_IMPORT: readonly CodeHostChoiceState[] = ['working', 'untested'];
