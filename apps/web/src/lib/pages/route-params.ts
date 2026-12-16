import { z } from 'zod';
import { idParamSchema } from '@tillerly/contracts/common/common.validators';
import { promptActorParamSchema } from '@tillerly/contracts/custom-prompts/custom-prompts.validators';
import { ticketKeySchema } from '@tillerly/runner/protocol/connectors/connectors.validators';
import { worktreeIdSchema } from '@tillerly/runner/protocol/worktrees/worktrees.validators';

// The parameters of the routes that have some, parsed once here with the API's own param schemas: a
// page below receives them typed, and a wrong URL answers "Page not found" instead of showing
// another page.
export const idRouteSchema = z.object({ id: idParamSchema });

// A ticket of a tracker, by its key: the one chosen on Start Workflow (D138).
export const ticketKeyRouteSchema = z.object({ key: ticketKeySchema });

// A worktree of the member's Runner, by the id it lists it with: the one chosen on Settings › Worktrees.
export const worktreeRouteSchema = z.object({ id: worktreeIdSchema });

// An actor's Prompt Library (07-PROMPTS.md): any of the four actors, as /api/prompts/active names it.
export const promptActorRouteSchema = z.object({ actor: promptActorParamSchema });

// A Custom prompt of an actor's Prompt Library, by its id.
export const promptRouteSchema = z.object({
  actor: promptActorParamSchema,
  promptId: idParamSchema,
});
