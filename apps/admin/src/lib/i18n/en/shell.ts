// The control panel's frame (D116): its header's pages, the theme, the page that is not there.
export const shell = {
  nav: {
    organizations: 'Organizations',
    promptBlocks: 'Prompt blocks',
  },
  theme: {
    toggle: 'Toggle theme',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
  },
  // An address no page of the panel answers, or a page's parameters that name nothing: said
  // with the address, and the way back to the organizations, the panel's home.
  notFound: {
    title: 'Page not found',
    empty: 'There is nothing at this address.',
    toOrganizations: 'Go to the organizations',
  },
} as const;
