import { initials } from '@tillerly/ui/lib/format/format';
import { cn } from '@tillerly/ui/lib/utils';
import { Avatar, AvatarFallback } from '@tillerly/ui/atoms/avatar';

interface MemberAvatarProps {
  name: string;
  // The member chosen: black, as the design marks it.
  chosen: boolean;
  size?: 'sm' | 'default' | 'lg';
}

// A member's initials in a circle (design/dashboard/reference/png/12-settings-teams.png).
export const MemberAvatar = ({ name, chosen, size = 'default' }: MemberAvatarProps) => (
  <Avatar size={size} aria-hidden>
    <AvatarFallback
      className={cn('text-2xs font-semibold', chosen && 'bg-primary text-primary-foreground')}
    >
      {initials(name)}
    </AvatarFallback>
  </Avatar>
);
