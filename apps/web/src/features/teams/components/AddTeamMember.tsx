import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@tillerly/ui/atoms/command';
import { useMembers } from '@/features/members';
import { Popover, PopoverContent, PopoverTrigger } from '@tillerly/ui/atoms/popover';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Async } from '@tillerly/ui/organisms/Async';
import { membersOutsideOf } from '../team-members';
import { useSetTeamMember } from '../queries';
import type { MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// The members of the organization not in the team yet, found by name or email.
const Candidates = ({
  team,
  members,
  onPick,
}: {
  team: TeamView;
  members: readonly MemberView[];
  onPick: (member: MemberView) => void;
}) => {
  const { t } = useTranslation('teams');
  const outside = membersOutsideOf(team, members);
  if (outside.length === 0) {
    return <p className="p-3 text-sm text-muted-foreground">{t('team.nobodyToAdd')}</p>;
  }
  return (
    <Command>
      <CommandInput placeholder={t('team.search')} aria-label={t('team.search')} />
      <CommandList>
        <CommandEmpty>{t('team.noMatch')}</CommandEmpty>
        <CommandGroup>
          {outside.map((member) => (
            <CommandItem
              key={member.id}
              value={`${member.name} ${member.email}`}
              onSelect={() => onPick(member)}
            >
              <span className="truncate">{member.name}</span>
              <span className="ml-auto truncate text-xs text-muted-foreground">{member.email}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
};

// A member of the organization put in the team, as a member of it (D50); their role changes from
// their row afterwards.
export const AddTeamMember = ({ team }: { team: TeamView }) => {
  const { t } = useTranslation('teams');
  const members = useMembers();
  const add = useSetTeamMember();
  const [open, setOpen] = useState(false);
  const pick = (member: MemberView) => {
    setOpen(false);
    add.mutate(
      { teamId: team.id, memberId: member.id, body: { role: 'member' } },
      { onSuccess: () => toast.success(t('team.added', { name: member.name, team: team.name })) },
    );
  };
  return (
    <div className="flex flex-col gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="w-fit">
            <PlusIcon data-icon="inline-start" />
            {t('team.addMember')}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <Async query={members}>
            {(list) => <Candidates team={team} members={list} onPick={pick} />}
          </Async>
        </PopoverContent>
      </Popover>
      <ErrorNotice error={add.error} />
    </div>
  );
};
