import { SearchIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { heldBy, useMe, type Access } from '@/features/members';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@tillerly/ui/atoms/command';
import { Kbd } from '@tillerly/ui/atoms/kbd';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@tillerly/ui/atoms/sidebar';
import { isPaletteShortcut, paletteOf } from './palette';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// **Search or jump** (D138): a field of the sidebar, or ⌘K anywhere, opens the list of what the
// person reaches; choosing one goes there.
export const CommandPalette = ({ access }: { access: Access }) => {
  const { t } = useTranslation('shell');
  const navigate = useNavigate();
  const held = heldBy(useMe().data);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isPaletteShortcut(event)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const go = (to: string) => {
    setOpen(false);
    void navigate(inShownTenant(to));
  };
  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            variant="outline"
            tooltip={t('palette.open')}
            onClick={() => setOpen(true)}
          >
            <SearchIcon />
            <span className="text-text-3">{t('palette.open')}</span>
            <Kbd className="ml-auto">{t('palette.shortcut')}</Kbd>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={t('palette.title')}
        description={t('palette.description')}
      >
        <Command>
          <CommandInput placeholder={t('palette.placeholder')} />
          <CommandList>
            <CommandEmpty>{t('palette.empty')}</CommandEmpty>
            {paletteOf(access, held).map((group) => (
              <CommandGroup key={group.heading} heading={t(group.heading)}>
                {group.entries.map((entry) => (
                  <CommandItem key={entry.to} onSelect={() => go(entry.to)}>
                    {t(entry.label)}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
};
