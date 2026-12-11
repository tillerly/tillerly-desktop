import { i18next } from './i18n';

// A day, in the window's language: when the machine was paired.
export const dayOf = (iso: string): string =>
  new Intl.DateTimeFormat(i18next.language, { dateStyle: 'medium' }).format(new Date(iso));
