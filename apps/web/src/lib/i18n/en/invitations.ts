// The invitations (D42, D43): the Invitations of Settings › Teams and their form, and the
// page an invitation's link opens. The control panel's are its own (D178).
export const invitations = {
  invitations: {
    title: 'Invitations',
    pending_one: '{{count}} pending',
    pending_other: '{{count}} pending',
    // An open invitation's line under its email: into what, by whom, until when.
    meta: '{{into}} · invited by {{inviter}} · expires {{expires}}',
    // No email is sent (D43): the inviter sends the link.
    footnote:
      'No email is sent. You copy the link and send it yourself; it can always be copied again.',
    empty: 'No open invitations.',
    organizationOnly: 'The organization · {{role}}',
    intoTeam: '{{team}} · {{role}}',
    // Who made an invitation of the platform's, which has no inviter (D114).
    bySuperAdmin: 'A super admin',
    copyLink: 'Copy link',
    copied: 'Link copied.',
    copyLinkOf: 'Copy the link of {{email}}',
    revoke: 'Revoke',
    revokeLabel: 'Revoke the invitation of {{email}}',
    revokeTitle: 'Revoke the invitation of {{email}}?',
    revokeDescription: 'Its link stops working. You can invite them again.',
    revokeConfirm: 'Revoke',
    revoked: 'Invitation revoked.',
  },
  invite: {
    label: 'Invite a person',
    email: 'Email',
    organizationRole: 'Role in the organization',
    team: 'Team',
    noTeam: 'None: the organization only',
    teamRole: 'Role in the team',
    submit: 'Create invitation',
    // Made, its link is copied at once; a browser with no clipboard leaves it on its row.
    copied_one:
      'Invitation made for {{email}}, its link copied. Send it: it works for {{count}} day.',
    copied_other:
      'Invitation made for {{email}}, its link copied. Send it: it works for {{count}} days.',
    notCopied: 'Invitation made for {{email}}. Its link could not be copied: copy it from its row.',
  },
  invalid: {
    email: 'Enter an email address.',
    name: 'Enter your name.',
    password: 'Choose a password of {{min}} characters or more.',
  },
  join: {
    title: 'Join an organization',
    invited: 'You have been invited to join an organization.',
    // What the link offers, read by its token before anything is asked (D115).
    titleOf: 'Join {{organization}}',
    offerOrganization: '{{email}} is invited as {{role}}.',
    offerTeam: '{{email}} is invited as {{role}}, and into the team {{team}} as {{teamRole}}.',
    join: 'Join',
    joined: 'You joined {{organization}}.',
    open: 'Open the dashboard',
    noToken: 'This link is not valid: open the one you were sent.',
    // An email that has an account signs in, and comes back to the link.
    hasAccount: 'You already have an account.',
    signInToJoin: 'Sign in to join',
    // An email with no account: a name and a password, then the person is signed in.
    name: 'Your name',
    password: 'Choose a password',
    passwordHint: '{{min}} characters or more.',
    // The hosted dashboard hands a member's link to Tillerly Desktop (D180); no download until the
    // installer.
    handOff: {
      title: 'You’re invited to {{organization}}',
      description: 'Open this invitation in Tillerly Desktop.',
      open: 'Open in Tillerly Desktop',
    },
  },
} as const;
