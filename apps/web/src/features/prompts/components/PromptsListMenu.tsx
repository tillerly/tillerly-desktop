import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { ListMenuContent, ListMenuRow, ListMenuSkeleton } from '@tillerly/ui/organisms/ListMenu';
import { promptsActorPath } from '@/lib/pages/paths/prompts';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { PROMPT_ACTORS } from '../library';
import { useLibrary } from '../queries';
import { ActorLines } from './PromptsActorList';

// The rows, each a link to its Library, once the library is read; its place while it is first read.
const MenuRows = () => {
  const library = useLibrary();
  if (library.isPending) {
    return <ListMenuSkeleton />;
  }
  return (
    <>
      {PROMPT_ACTORS.map((actor) => (
        <ListMenuRow key={actor}>
          <NavLink to={inShownTenant(promptsActorPath(actor))}>
            <ActorLines actor={actor} library={library.data} />
          </NavLink>
        </ListMenuRow>
      ))}
    </>
  );
};

// Prompts' list in a menu, the sidebar collapsed to its icons (D218): the four, each a link to its
// Library, what its sessions run under its name — its name alone when the library could not be read,
// as the list says it. The list's own query.
export const PromptsListMenu = () => {
  const { t } = useTranslation('prompts');
  return (
    <ListMenuContent title={t('list.title')}>
      <MenuRows />
    </ListMenuContent>
  );
};
