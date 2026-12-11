// The passwords (D115): the page a password link opens, Change password, and the link
// an organization admin makes for a member. The refusals are the API's sentences: "This link has
// expired or was already used. Ask for a new one.", "Your current password is wrong.".
export const passwords = {
  link: {
    title: 'Set your password',
    description: 'Choose the password you will sign in with.',
    noToken: 'This link is not valid: open the one you were sent.',
    for: 'For {{email}}.',
    password: 'New password',
    // "sign-ins", never "sessions": a session is a run.
    hint: 'Use {{min}} characters or more. Setting it ends your other sign-ins.',
    submit: 'Set password',
    // The hosted dashboard hands the link to Tillerly Desktop (D180), as the invitation's page does.
    handOff: {
      description: 'Open this link in Tillerly Desktop.',
      open: 'Open in Tillerly Desktop',
    },
  },
  change: {
    menu: 'Change password',
    title: 'Change your password',
    description: 'Your other sign-ins end; this one stays.',
    current: 'Current password',
    password: 'New password',
    hint: 'Use {{min}} characters or more.',
    submit: 'Change password',
    cancel: 'Cancel',
    done: 'Password changed.',
  },
  memberLink: {
    title: 'Password link for {{name}}',
    // The sentence about the person is written with "their". Shown once.
    description_one:
      'Send this link to {{name}}. It sets their password once, within {{count}} hour, and ends their sign-ins. It is shown only now: a new one replaces it.',
    description_other:
      'Send this link to {{name}}. It sets their password once, within {{count}} hours, and ends their sign-ins. It is shown only now: a new one replaces it.',
    link: 'Password link',
    copy: 'Copy link',
    copied: 'Link copied.',
    done: 'Done',
  },
  invalid: {
    current: 'Enter your current password.',
    password: 'Choose a password of {{min}} characters or more.',
  },
} as const;
