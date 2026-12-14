import { pageOf } from '@/lib/pages/page';
import { SignInPage } from './components/SignInPage';
import { SIGN_IN_PATH } from '@/lib/pages/paths/sign-in';

// The page a person signs in on, outside the frame: they are nobody to it yet.
export const SIGN_IN_PAGE = pageOf({ path: SIGN_IN_PATH, place: 'outside' }, () => <SignInPage />);
