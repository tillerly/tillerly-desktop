import { pageOf } from '@/lib/pages/page';
import { PasswordResetPage } from './components/PasswordResetPage';
import { PASSWORD_RESET_PATH } from '@/lib/pages/paths/password-resets';

// The page a person resets a forgotten password on, outside every tenant.
export const PASSWORD_RESET_PAGE = pageOf({ path: PASSWORD_RESET_PATH, place: 'outside' }, () => (
  <PasswordResetPage />
));
