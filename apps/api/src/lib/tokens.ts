import { createHash, randomBytes } from 'node:crypto';

/** A random secret for links and sessions (256 bits, URL-safe). Show it once; store only its hash. */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/** What gets stored in the database instead of the token itself. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
