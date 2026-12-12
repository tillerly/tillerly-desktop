// The setup of the package's own tests, run alone: its own words only, the zone pinned.
//
// What jsdom lacks, as the applications' tests stand it in; its words in English under its namespace;
// the DOM cleaned after each test.
import '@tillerly/ui/test/jsdom-gaps';
import { cleanup } from '@testing-library/react';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach } from 'vitest';
import { UI_NAMESPACE, uiResources } from '@tillerly/ui/i18n/resources';

// The package's words, as an application gives them: English, under the package's namespace.
void i18next.use(initReactI18next).init({
  resources: { en: { [UI_NAMESPACE]: uiResources.en } },
  lng: 'en',
  defaultNS: UI_NAMESPACE,
  ns: [UI_NAMESPACE],
  interpolation: { escapeValue: false },
  initAsync: false,
});

afterEach(() => {
  cleanup();
});
