import { ui } from './en';

// The namespace the package's words live under, in every application's i18next: a component of the
// package names it (useTranslation(UI_NAMESPACE)), never the application's default namespace, which
// is the application's own.
export const UI_NAMESPACE = 'ui';

// The package's bundles by language, which an application adds to its resources under UI_NAMESPACE.
// English is the first language: another is a sibling of en.ts that `satisfies` its shape.
export const uiResources = { en: ui } as const;
