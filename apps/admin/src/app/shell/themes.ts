import type { ParseKeys } from 'i18next';

// The choices of the shadcn/ui dark mode guide: light, dark, or the system's.
export const THEMES: readonly { value: string; label: ParseKeys<'shell'> }[] = [
  { value: 'light', label: 'theme.light' },
  { value: 'dark', label: 'theme.dark' },
  { value: 'system', label: 'theme.system' },
];
