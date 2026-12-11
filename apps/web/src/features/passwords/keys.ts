// The password links: what one link is for, read by its token, kept in memory only, as the token.
// A password link is no tenant's: its keys have none.
export const passwordLinksKeys = {
  all: ['password-links'],
  offer: (token: string) => ['password-links', 'offer', token],
};
