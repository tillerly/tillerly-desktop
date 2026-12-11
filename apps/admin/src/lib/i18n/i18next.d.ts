import 'i18next';
import type { DEFAULT_NAMESPACE, en } from './resources';

// The English bundle types every key: t('runs:status.runing') does not compile.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: typeof DEFAULT_NAMESPACE;
    resources: typeof en;
  }
}
