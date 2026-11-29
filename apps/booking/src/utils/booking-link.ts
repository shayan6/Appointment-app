/** The business's slug from a /b/:slug booking link, or null for any other path. */
export function slugFromPath(pathname: string): string | null {
  const match = /^\/b\/([^/]+)\/?$/.exec(pathname);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

/** A customer's own booking: the reference and the secret from their link. */
export interface ManageLink {
  ref: string;
  token: string;
}

/**
 * The booking from a /m/:ref?t=<token> link, or null for any other path.
 * Short on purpose: the link goes out by SMS, where every character counts.
 */
export function manageLinkFromLocation(pathname: string, search: string): ManageLink | null {
  const match = /^\/m\/([^/]+)\/?$/.exec(pathname);
  const token = new URLSearchParams(search).get('t');
  return match?.[1] && token ? { ref: decodeURIComponent(match[1]), token } : null;
}

/** The link customers keep to change or cancel their booking. */
export function buildManageLink(
  link: ManageLink,
  origin = globalThis.location?.origin ?? '',
): string {
  return `${origin}/m/${encodeURIComponent(link.ref)}?t=${encodeURIComponent(link.token)}`;
}
