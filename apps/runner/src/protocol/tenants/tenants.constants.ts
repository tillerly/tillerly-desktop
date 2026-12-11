// The longest name of a tenant a job or a notification carries: an organization's name is at most 100
// characters (the API's organizationNameSchema); the room above it is the wire's, never a name's.
export const WORK_TENANT_NAME_MAX = 200;

// The name a person's own tenant is told by: never on screen as "tenant".
export const PERSONAL_TENANT_NAME = 'Personal';
