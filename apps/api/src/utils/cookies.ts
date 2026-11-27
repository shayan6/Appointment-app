/**
 * Reading and writing cookies, for the dashboard's session cookie.
 * Small enough that a plugin isn't worth a dependency.
 */

/** "a=1; b=two" → { a: '1', b: 'two' }. Malformed parts are skipped. */
export function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator <= 0) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!name || name in cookies) continue;
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      // A value that isn't valid percent-encoding can't be one of ours.
    }
  }
  return cookies;
}

export type CookieOptions = {
  /** 0 deletes the cookie */
  maxAgeSeconds: number;
  /** Only sent over HTTPS. On in production. */
  secure: boolean;
};

/**
 * A Set-Cookie value that JavaScript can't read (HttpOnly) and that browsers don't
 * send with requests started by other sites (SameSite=Lax), which blocks CSRF.
 */
export function serializeCookie(name: string, value: string, options: CookieOptions): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (options.secure) parts.push('Secure');
  return parts.join('; ');
}
