import { useNeedsYouAnnouncement } from '../use-needs-you-announcement';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';

// Tells a screen reader, once, that a Builder ticket came to need the member. The region is
// mounted with the page, whatever list is shown, so that a change of its text is read.
export const NeedsYouAnnouncer = ({ active }: { active: BuilderTicketView[] | undefined }) => (
  <p role="status" className="sr-only">
    {useNeedsYouAnnouncement(active)}
  </p>
);
