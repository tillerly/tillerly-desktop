// The invitations a registry of the control panel lists (D42, D114, D116): their columns, their line,
// their actions, and the link of one just made.
export const invitations = {
  columns: {
    email: 'Email',
    into: 'Into',
    invitedBy: 'Invited by',
    expires: 'Expires',
    actions: 'Actions',
  },
  invitations: {
    empty: 'No open invitations.',
    organizationOnly: 'The organization · {{role}}',
    intoTeam: '{{team}} · {{role}}',
    // Who made an invitation of the platform's, which has no inviter (D114).
    bySuperAdmin: 'A super admin',
    copyLink: 'Copy link',
    copied: 'Link copied.',
    menu: 'Actions for the invitation of {{email}}',
    revoke: 'Revoke',
    revokeTitle: 'Revoke the invitation of {{email}}?',
    revokeDescription: 'Its link stops working. You can invite them again.',
    revokeConfirm: 'Revoke',
    revoked: 'Invitation revoked.',
  },
  invite: {
    link: 'Link of the invitation',
    copy: 'Copy link',
    done: 'Done',
  },
} as const;
