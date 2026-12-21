// The words of the credentials feature, in the first language: a credential's form and its summary,
// for a connector or for the harness — its health, its expiry, its scheme. They are the terms of
// CONTEXT.md: credential, connector, harness.
export const credentials = {
  // A credential's health, a connector's or a harness's: the last Test connection, or what the
  // harness reported in a run.
  health: {
    ok: 'Connected',
    error: 'Problem',
    unknown: 'Not checked',
  },
  // A credential's expiry. "renew it" is the action the member owes: the agents stop when it expires.
  expiry: {
    none: 'No expiry set',
    expired: 'Expired: renew it',
    // The whole days before its last valid day: none on that day itself.
    expiring_zero: 'Expires today: renew it',
    expiring_one: 'Expires in {{count}} day: renew it',
    expiring_other: 'Expires in {{count}} days: renew it',
    ok_one: 'Valid for {{count}} day',
    ok_other: 'Valid for {{count}} days',
  },
  // How a stored secret is sent to its service, as the Add form offers it.
  authScheme: {
    bearer: 'Bearer token',
    basic: 'Basic (email + token)',
    key_pair: 'API key + application key',
  },
  // Between the facts of a line: "Expires in 3 days · tested 3 hours ago".
  factSeparator: ' · ',
  // The form that stores a new credential, for a connector or for the harness. Its secret fields
  // always start empty: a stored secret never comes back from the API.
  form: {
    accountEmail: 'Account email',
    secret: {
      basic: 'API token',
      bearer: 'Token',
      key_pair: 'API key',
    },
    applicationKey: 'Application key',
    expiresOn: 'Expires on',
    // The figure is the API's EXPIRING_WITHIN_DAYS.
    expiryHint_one:
      'The dashboard warns you {{count}} day before, and the agents stop when it expires.',
    expiryHint_other:
      'The dashboard warns you {{count}} days before, and the agents stop when it expires.',
    // A save is a test: the button says so while it waits for the service.
    save: 'Save and test',
    saving: 'Saving and testing…',
  },
  // What a field the contract's schema refused needs, said beside it. The bounds are the schema's.
  invalid: {
    label: 'Write a label of up to {{max}} characters.',
    // A Basic credential's username: the account's email, the API refusing any other text.
    username: 'Write the account’s email, such as ada@acme.example, of up to {{max}} characters.',
    // A token or a key pasted: refused only by its length, far above any service's.
    secret: 'Paste a value of up to {{max}} characters.',
    expiresAt: 'Pick a day, or leave it empty.',
  },
  // A stored credential: never its secret, only what identifies it and when it expires.
  summary: {
    // Its health once tested: whether the service accepted the secret.
    works: 'Works',
    expiresOn: 'Expires on {{day}}',
    noExpiryDate: 'No expiry date: set it to be warned before it expires.',
    tested: 'tested {{when}}',
    renew: 'Renew',
    replace: 'Replace',
    changeExpiry: 'Change expiry date',
    save: 'Save',
    remove: 'Remove',
    removeTitle: 'Remove {{label}}?',
    // What is lost: the runs that need it wait.
    removeDescription: 'The agents that need it stop until you add a new one.',
    removeConfirm: 'Remove',
  },
} as const;
