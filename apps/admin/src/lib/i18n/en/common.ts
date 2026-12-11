// The words the control panel's screens share, owned by no feature. What the interface's package says
// is its own bundle, `ui` (D178).
export const common = {
  clipboard: {
    // A page served over plain http, from another machine: the browser gives it no clipboard.
    unavailable: 'This browser does not let the page copy here: select the text and copy it.',
  },
} as const;
