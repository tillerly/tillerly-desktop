import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_NAMESPACE, LANGUAGES, resources } from './resources';

const FALLBACK_LANGUAGE = 'en';

// The language of the browser, when the dashboard has it; English otherwise.
const browserLanguage = (): string =>
  navigator.languages
    .map((tag) => tag.split('-')[0] ?? '')
    .find((language) => (LANGUAGES as string[]).includes(language)) ?? FALLBACK_LANGUAGE;

// The bundles are part of the app (no HTTP backend: the dashboard is local and works offline), so
// init is synchronous and the first render already has its words. A key missing in another
// language falls back to the English sentence, never to the key.
void i18next.use(initReactI18next).init({
  resources,
  lng: browserLanguage(),
  fallbackLng: FALLBACK_LANGUAGE,
  defaultNS: DEFAULT_NAMESPACE,
  ns: Object.keys(resources.en),
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
});

// The dashboard's i18next, initialised once with every bundle in the browser's language, English
// when it has none: what a module outside a component translates with.
export { i18next as i18n };
