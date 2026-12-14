import { pageOf } from '@/lib/pages/page';
import { JoinPage } from './components/JoinPage';
import { JOIN_PATH } from '@/lib/pages/paths/invitations';

// The page an invitation's link opens, outside the frame: the person may be of no organization yet.
export const JOIN_PAGE = pageOf({ path: JOIN_PATH, place: 'outside' }, () => <JoinPage />);
