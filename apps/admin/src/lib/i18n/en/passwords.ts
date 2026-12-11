// The passwords in the control panel (D115): Change password, and the link a super admin
// makes for someone of an organization. The refusal is the API's sentence: "Your current password is
// wrong.".
export const passwords = {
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
    menu: 'Password link',
    title: 'Password link for {{name}}',
    // The sentence about the person written with "their". Shown once.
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
