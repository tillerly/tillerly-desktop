import { i18n } from '@/lib/i18n/i18n';
import type { TrailCrumb } from '@tillerly/ui/molecules/Trail';
import { PLATFORM_PATH } from './paths';

// The way to an organization's registry: the organizations, a link, before its name.
export const registryCrumbs = (): TrailCrumb[] => [
  { label: i18n.t('platform:organizations.title'), to: PLATFORM_PATH },
];
