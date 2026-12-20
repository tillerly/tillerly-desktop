// The sentence the dashboard shows for a refusal, by its code. A refusal shows the API's own English
// message, which carries the names and values of the refusal (CONTEXT.md, Decisions); a code is here
// only when its refusal has none, and its sentence says what the person does next — the service busy
// with others' work at that instant (D122).
export const errors = {
  BUSY_TRY_AGAIN: 'The service is busy with other work right now. Try again in a moment.',
  // The API's refusal names the prompt by its id, which the member never sees: the sentence names
  // what to do instead (07-PROMPTS.md, Archive refused).
  // Too many codes sent to one email: the API's message says the minutes; the sentence says
  // what to do — wait, then ask for a new code.
  TOO_MANY_CODES_SENT:
    'Too many codes were sent to this email. Wait a few minutes, then ask for a new one.',
  PROMPT_IS_ACTIVE:
    'This prompt holds the version that runs. Go back to the default or activate another prompt first.',
  // The phase 2's refusals (D185): the dashboard hides its entries without
  // `online`, so a person meets these only by a link or a page left open; the sentence says where they
  // are and what they do instead.
  ONLINE_ENTITLEMENT_REQUIRED:
    'This is part of Tillerly online, which your account does not have. Everything else works on this machine.',
  ONLINE_INSTANCE_REQUIRED:
    'This is part of Tillerly online. On this machine, Tillerly Desktop signs you in by itself.',
  // An organization's people asked for in the person's own tenant (D174): never offered there, so
  // met only by a link or a page left open. The tenant is never on screen: the person reads "Personal".
  NOT_AN_ORGANIZATION:
    'Only an organization has teams, members and invitations: there are none in Personal.',
} as const;
