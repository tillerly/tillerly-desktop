import { pageOf } from '@/lib/pages/page';
import { RegisterPage } from './components/RegisterPage';
import { REGISTER_PATH } from '@/lib/pages/paths/registrations';

// The page a person registers on, outside every tenant: they are nobody to it yet.
export const REGISTER_PAGE = pageOf({ path: REGISTER_PATH, place: 'outside' }, () => (
  <RegisterPage />
));
