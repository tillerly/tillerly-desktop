import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useTranslation } from 'react-i18next';
import { NavLink, useMatch } from 'react-router';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from '@tillerly/ui/atoms/sidebar';
import { GlyphLines } from '@tillerly/ui/molecules/GlyphLines';
import { SELECTED_ENTRY } from '@tillerly/ui/molecules/selection';
import { actorNameOf, actorPromptsOf, PROMPT_ACTORS, runsGlyphOf, runsLineOf } from '../library';
import { PROMPTS_ACTOR_ROUTE, PROMPTS_PATH, promptsActorPath } from '@/lib/pages/paths/prompts';
import { useLibrary } from '../queries';
import type { PromptLibraryView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { inShownTenant, patternInShownTenant } from '@/lib/pages/tenant-paths';

interface ActorRowProps {
  actor: ActorType;
  library: PromptLibraryView | undefined;
  selected: boolean;
}

// What an actor's sessions run, under its name; when the library could not be read, its name alone:
// the actors are the code's, and stay. A row of the list, and of its menu (D218).
export const ActorLines = ({ actor, library }: Omit<ActorRowProps, 'selected'>) => {
  const part = actorPromptsOf(library, actor);
  if (part === null) {
    return <span className="truncate">{actorNameOf(actor)}</span>;
  }
  return (
    <GlyphLines
      glyph={runsGlyphOf(part.active)}
      title={actorNameOf(actor)}
      meta={runsLineOf(part.active)}
    />
  );
};

const ActorRow = ({ actor, library, selected }: ActorRowProps) => (
  <SidebarMenuItem>
    <SidebarMenuButton asChild size="lg" isActive={selected} className={SELECTED_ENTRY}>
      <NavLink to={inShownTenant(promptsActorPath(actor))}>
        <ActorLines actor={actor} library={library} />
      </NavLink>
    </SidebarMenuButton>
  </SidebarMenuItem>
);

// The actors while the library is first read: a skeleton row each.
const ActorRows = ({ shown }: { shown: string | null }) => {
  const library = useLibrary();
  if (library.isPending) {
    return (
      <>
        {PROMPT_ACTORS.map((actor) => (
          <SidebarMenuSkeleton key={actor} showIcon />
        ))}
      </>
    );
  }
  return (
    <>
      {PROMPT_ACTORS.map((actor) => (
        <ActorRow key={actor} actor={actor} library={library.data} selected={actor === shown} />
      ))}
    </>
  );
};

const Actors = () => {
  const { t } = useTranslation('prompts');
  const shown = useMatch(patternInShownTenant(`${PROMPTS_ACTOR_ROUTE}/*`))?.params.actor ?? null;
  return (
    <nav
      aria-label={t('list.title')}
      className="flex flex-1 flex-col group-data-[collapsible=icon]:hidden"
    >
      <SidebarGroup>
        <SidebarGroupLabel>{t('list.title')}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            <ActorRows shown={shown} />
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </nav>
  );
};

// The four actors, in the sidebar under the navigation while Prompts is open (07-PROMPTS.md, Sidebar
// list): each a link to its Library, what its sessions run under its name, the one shown marked.
// Hidden when the sidebar is collapsed to its icons, where Prompts' icon opens it in a menu
// (PromptsListMenu, D218).
export const PromptsActorList = () => {
  const inPrompts = useMatch(patternInShownTenant(`${PROMPTS_PATH}/*`));
  if (inPrompts === null) {
    return null;
  }
  return <Actors />;
};
