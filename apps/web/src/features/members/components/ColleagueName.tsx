import { useIsMine } from '../queries';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';

// Whose a colleague's work is, as a line under it in a list: their name (D69). Nothing on
// the viewer's own. The name is data, never a sentence.
export const ColleagueName = ({ owner }: { owner: OwnerView }) => {
  const mine = useIsMine()(owner);
  if (mine) {
    return null;
  }
  return <span className="block truncate text-xs text-muted-foreground">{owner.name}</span>;
};
