// The words of the actors feature, in the first language. There is no Agents page (the agents
// are the code's); only how many tickets the resolvers work at once is chosen: each member
// their own on Settings › Harness (D58), up to the organization's limit, which its admins set on
// Settings › Organization (D72).
export const actors = {
  // The member's own resolvers, said as what they mean to the member: a place each on their Runner.
  slots: {
    label: 'Tickets worked at once',
    description:
      'How many resolvers run on your machine, one ticket each. Your organization allows up to {{maximum}}.',
    decrease: 'Work fewer tickets at once',
    increase: 'Work more tickets at once',
    // The resolvers the number makes: a ticket stays on the one that took it.
    range_one: 'Resolver 1. A ticket stays on its resolver.',
    range_other: 'Resolver 1 to Resolver {{count}}. A ticket stays on its resolver.',
    // Lowering makes the tickets of the resolvers turned off wait (no takeover, D58); it is refused
    // while one of them has a session queued or running.
    lower: {
      title: 'Lower your resolvers to {{number}}?',
      description_one: 'The tickets of your resolver {{first}} wait until you raise it again.',
      description_other:
        'The tickets of your resolvers {{first}} to {{last}} wait until you raise them again.',
      confirm: 'Lower to {{number}}',
    },
  },
  // The organization's limit (D72), an admin's: shown to them only.
  maximum: {
    title: 'Tickets worked at once',
    hint: 'Each member chooses how many tickets they work at once, on Settings › Harness, up to this limit.',
    label: 'Most tickets a member works at once',
    decrease: 'Lower the limit',
    increase: 'Raise the limit',
    range_one: 'Up to 1 ticket per member.',
    range_other: 'Up to {{count}} tickets per member.',
    // Lowering it changes other members' work, so it asks first; it is never refused.
    lower: {
      title: 'Lower the limit to {{number}}?',
      description_one:
        'Members working more than 1 ticket at once are brought down to 1. The tickets of their resolvers turned off wait until they raise them again; a session already running finishes.',
      description_other:
        'Members working more than {{count}} tickets at once are brought down to {{count}}. The tickets of their resolvers turned off wait until they raise them again; a session already running finishes.',
      confirm: 'Lower to {{number}}',
    },
  },
} as const;
