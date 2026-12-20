// The control panel (D35, D114, D116): the super admin's frame of its own, the organizations and
// an organization's registry — its people, its teams, its open invitations; never its work. The roles'
// words are the members bundle's, an invitation's row the invitations bundle's, a password link's
// dialog the passwords bundle's. The refusals are the API's own sentences.
export const platform = {
  frame: {
    // Said under the product's name, in the panel's header: where the super admin is.
    title: 'Control panel',
    // The header's entries, for a screen reader: the panel's pages.
    navigation: 'Control panel pages',
  },
  organizations: {
    title: 'Organizations',
    description: 'Every organization of the platform, with its people, teams and open invitations.',
    // The empty state names the action that fills it.
    empty: 'No organizations yet. Create the first one.',
    columns: {
      name: 'Organization',
      admins: 'Admins',
      members: 'Members',
      teams: 'Teams',
      openInvitations: 'Open invitations',
      createdAt: 'Created',
    },
  },
  newOrganization: {
    action: 'New organization',
    title: 'New organization',
    description: 'Its name, as its people will read it. Invite its first admin next.',
    name: 'Name',
    submit: 'Create organization',
    created: '{{name}} created.',
  },
  registry: {
    // D35: the platform sees an organization's registry, never its work.
    description: 'Created on {{date}}. Its people, teams and open invitations; never its work.',
    people: {
      title: 'People',
      empty: 'No one yet. Invite the first admin of the organization.',
      deactivated: 'Deactivated',
      menu: 'Actions for {{name}}',
      columns: {
        name: 'Name',
        email: 'Email',
        role: 'Role',
        actions: 'Actions',
      },
    },
    teams: {
      title: 'Teams',
      // D50: the organization's admins make its teams, never the platform.
      empty: 'No teams yet: the admins of the organization make them.',
      columns: {
        name: 'Team',
        members: 'Members',
      },
    },
    invitations: {
      title: 'Open invitations',
    },
  },
  invite: {
    action: 'Invite',
    title: 'Invite a person',
    // D114: the platform invites into the organization only; its admins put people in teams.
    description_one:
      'They join the organization with a link you send them. It works for {{count}} day. Its admins put them in teams.',
    description_other:
      'They join the organization with a link you send them. It works for {{count}} days. Its admins put them in teams.',
    email: 'Email',
    role: 'Role in the organization',
    submit: 'Create invitation',
    readyTitle: 'Invitation ready',
    readyDescription_one:
      'Send this link to {{email}}. It works for {{count}} day, and you can copy it again from the open invitations.',
    readyDescription_other:
      'Send this link to {{email}}. It works for {{count}} days, and you can copy it again from the open invitations.',
  },
  // The built-in blocks of the Prompt Studio's library (07-PROMPTS.md §3): the platform's,
  // the same for every organization. "Block" and "Built-in" are CONTEXT.md's Prompt block.
  promptBlocks: {
    title: 'Prompt blocks',
    description:
      "The built-in blocks of every member's Prompt Studio, in this order. A change reaches their Block Library at its next read; prompts that already contain a block keep their copy.",
    empty: "No built-in blocks yet. Members' Prompt Studios offer none until you create the first.",
    // The four kinds of agent are "agents" on screen, as on the dashboard: "actor" is the code's word.
    everyActor: 'Every agent',
    columns: {
      name: 'Block',
      id: 'Id',
      actors: 'For',
      description: 'Description',
      actions: 'Actions',
    },
    moveUp: 'Move {{name}} up',
    moveDown: 'Move {{name}} down',
    menu: 'Actions for {{name}}',
    edit: 'Edit',
    delete: 'Delete',
    // The ticket's words: a block is copied into a prompt, never linked (D169).
    deleteTitle: 'Delete the block {{name}}?',
    deleteDescription: "Members' prompts that already contain this block keep their copy.",
    deleteConfirm: 'Delete block',
    deleted: '{{name}} deleted.',
  },
  blockForm: {
    newAction: 'New block',
    newTitle: 'New block',
    editTitle: 'Edit {{name}}',
    description:
      "Every member's Block Library offers it. Its text is copied into a prompt as it is: never a workflow tool, only the placeholders of its agents.",
    id: 'Id',
    idDescription:
      'Lowercase words joined by hyphens, as testing or role-and-objective. It never changes.',
    name: 'Name',
    blockDescription: 'Description',
    actors: 'For',
    text: 'Text',
    create: 'Create block',
    save: 'Save block',
    created: '{{name}} created.',
    saved: '{{name}} saved.',
  },
  invalid: {
    name: 'Enter a name of at most {{max}} characters.',
    email: 'Enter an email address.',
    blockId: 'Enter lowercase words joined by hyphens, at most {{max}} characters.',
    blockName: 'Enter a name of at most {{max}} characters.',
    blockDescription: 'Enter a description of at most {{max}} characters.',
    blockActors: 'Choose at least one agent.',
    blockText: 'Write the text of the block, at most {{max}} characters.',
  },
} as const;
