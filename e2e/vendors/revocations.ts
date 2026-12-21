// The tokens a test revoked at the fake vendors: a credential stored while the vendor accepted it, then
// refused by every fake (401), as a vendor refuses a token revoked on its side. A token typed and
// refused is never stored (D223), so a refused credential stored is reached this way.
export class Revocations {
  private tokens = new Set<string>();

  reset(): void {
    this.tokens = new Set();
  }

  revoke(token: string): void {
    this.tokens.add(token);
  }

  // Whether the request carries a revoked token: as a bearer token, or as the password of Basic auth.
  refuses(authorization: string | undefined): boolean {
    return this.tokens.has(this.tokenOf(authorization ?? ''));
  }

  // The token of a bearer header, or the password of a Basic one (`user:password`, base64); none
  // for a header of another shape.
  private tokenOf(authorization: string): string {
    const bearer = /^Bearer (?<token>.+)$/.exec(authorization);
    if (bearer?.groups) {
      return bearer.groups.token;
    }
    const basic = /^Basic (?<encoded>.+)$/.exec(authorization);
    const decoded = Buffer.from(basic?.groups?.encoded ?? '', 'base64').toString('utf8');
    return /^[^:]*:(?<password>.*)$/.exec(decoded)?.groups?.password ?? '';
  }
}
