/** Where to go after signing in. Anything that is not a page of this site becomes the front page. */
export function safePath(wanted: string | null | undefined): string {
  if (!wanted?.startsWith('/')) return '/';
  const home = 'http://sideline.invalid';
  const url = URL.canParse(wanted, home) ? new URL(wanted, home) : null;
  return url?.origin === home ? url.pathname + url.search : '/';
}

export const signInPath = (from: string) => (from === '/' ? '/sign-in' : `/sign-in?next=${encodeURIComponent(from)}`);
