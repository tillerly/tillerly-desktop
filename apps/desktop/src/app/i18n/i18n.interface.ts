// The Runner app's bundle typed for i18next, in the main process and the window alike.
import type { APP_RESOURCES } from './i18n.constants';

// The keys of the Runner app's bundle, typed for i18next: a key missing does not compile, in the main
// process and in the window alike.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'app';
    resources: (typeof APP_RESOURCES)['en'];
  }
}
