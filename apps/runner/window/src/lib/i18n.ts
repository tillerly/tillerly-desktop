import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { APP_LANGUAGE, APP_NAMESPACE, APP_RESOURCES } from '@runner/runner-app/i18n/i18n.constants';
import '@runner/runner-app/i18n/i18n.interface';

// The window's words: the Runner app's one bundle, which its menu reads too — English first.
void i18next.use(initReactI18next).init({
  lng: APP_LANGUAGE,
  ns: [APP_NAMESPACE],
  defaultNS: APP_NAMESPACE,
  resources: APP_RESOURCES,
  initAsync: false,
  interpolation: { escapeValue: false },
});

// The window's i18next, its words the Runner app's one bundle.
export { i18next };
