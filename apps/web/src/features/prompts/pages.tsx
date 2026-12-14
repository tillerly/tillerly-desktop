import { ScrollTextIcon } from 'lucide-react';
import { Navigate } from 'react-router';
import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { promptActorRouteSchema, promptRouteSchema } from '@/lib/pages/route-params';
import { FIRST_ACTOR } from './library';
import {
  PROMPT_ROUTE,
  PROMPTS_ACTOR_ROUTE,
  PROMPTS_PATH,
  promptsActorPath,
} from '@/lib/pages/paths/prompts';
import { PromptLibrary } from './PromptLibrary';
import { StudioPage } from './studio/StudioPage';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The pages of Prompts: its entry, which opens on the first actor's Library, an actor's Prompt
// Library, and the Prompt Studio on a Custom prompt.
//
// Prompts, in the sidebar after Policies: it opens on the first actor's Library (07-PROMPTS.md).
export const PROMPTS_PAGE = pageOf(
  {
    path: PROMPTS_PATH,
    place: 'frame',
    nav: { label: 'nav.prompts', icon: ScrollTextIcon, badge: null },
  },
  () => <Navigate to={inShownTenant(promptsActorPath(FIRST_ACTOR))} replace />,
);

// An actor's Prompt Library, the Custom prompt of ?prompt= chosen, else its Default prompt; an unknown
// actor is Page not found.
export const PROMPTS_ACTOR_PAGE = parsedPageOf(
  { path: PROMPTS_ACTOR_ROUTE, place: 'frame' },
  promptActorRouteSchema,
  ({ actor }) => <PromptLibrary actor={actor} />,
);

// A Custom prompt of an actor: the Prompt Studio; the Library chooses one with ?prompt=.
export const PROMPT_PAGE = parsedPageOf(
  { path: PROMPT_ROUTE, place: 'frame' },
  promptRouteSchema,
  ({ actor, promptId }) => <StudioPage actor={actor} promptId={promptId} />,
);
