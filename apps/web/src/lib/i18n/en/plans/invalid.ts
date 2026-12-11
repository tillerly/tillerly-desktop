// The plans' refusals of a form (en/plans.ts spreads them into the namespace).
export const invalidWords = {
  // What the contract refuses in a form, said beside the field, with the contract's bounds.
  invalid: {
    title: 'Write a title of {{min}} to {{max}} characters.',
    projectIds: 'Pick at least one repository.',
    brief: 'Write what you want to build, in at most {{max}} characters.',
    summary: 'Write a summary of at most {{max}} characters.',
    content: 'Write a message of at most {{max}} characters.',
    impactedService: 'Write the impacted service, in at most {{max}} characters.',
    position: 'Write a whole number of {{min}} or more, or leave it empty.',
    description: 'Write a description of at most {{max}} characters.',
    tags: 'Write {{min}} to {{max}} tags, lowercase and hyphen-separated.',
    body: 'Write the body, in at most {{max}} characters.',
    term: 'Write a term of at most {{max}} characters.',
    definition: 'Write a definition of at most {{max}} characters.',
  },
} as const;
