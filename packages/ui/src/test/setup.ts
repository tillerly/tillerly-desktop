// The setup of the package's own tests, run alone: its own words only, the zone pinned.
//
// Its words in English under its namespace; the editor's range measures that jsdom lacks; the DOM
// cleaned after each test.
import { cleanup } from '@testing-library/react';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach } from 'vitest';
import { UI_NAMESPACE, uiResources } from '@tillerly/ui/i18n/resources';

// Whether an instant has crossed into the next day depends on the zone asking: pinned here, as in the
// applications' tests.
process.env.TZ = 'Europe/Rome';

// The package's words, as an application gives them: English, under the package's namespace.
void i18next.use(initReactI18next).init({
  resources: { en: { [UI_NAMESPACE]: uiResources.en } },
  lng: 'en',
  defaultNS: UI_NAMESPACE,
  ns: [UI_NAMESPACE],
  interpolation: { escapeValue: false },
  initAsync: false,
});

// The editor (CodeMirror) measures the text's ranges to place the cursor: jsdom lays nothing out, and
// has neither measure: every range is empty.
const rangeMeasures: Partial<Pick<Range, 'getClientRects' | 'getBoundingClientRect'>> =
  Range.prototype;
rangeMeasures.getClientRects ??= () => document.createElement('div').getClientRects();
rangeMeasures.getBoundingClientRect ??= () => new DOMRect();

afterEach(() => {
  cleanup();
});
