/** The business's slug from a /b/:slug booking link, or null for any other path. */
export function slugFromPath(pathname: string): string | null {
  const match = /^\/b\/([^/]+)\/?$/.exec(pathname);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}
