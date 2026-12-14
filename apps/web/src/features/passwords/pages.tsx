import { pageOf } from '@/lib/pages/page';
import { PasswordLinkPage } from './components/PasswordLinkPage';
import { PASSWORD_PATH } from '@/lib/pages/paths/passwords';

// The page a password link opens, outside the frame: the person signs in by it.
export const PASSWORD_PAGE = pageOf({ path: PASSWORD_PATH, place: 'outside' }, () => (
  <PasswordLinkPage />
));
