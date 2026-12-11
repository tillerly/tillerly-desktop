// The token of a link the API writes — an invitation's (`/join#<token>`), a password link's
// (`/password#<token>`): what follows the #, which no server logs; none when it is empty.
export const tokenOfHash = (hash: string): string | null => {
  const token = hash.replace(/^#/, '').trim();
  return token === '' ? null : token;
};
