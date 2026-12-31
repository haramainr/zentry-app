export const INTERNAL_LOGIN_DOMAIN = 'zentry.com';

/**
 * Normalizes a login identifier (bare username or email) into a valid email
 * string for Supabase Auth while remaining compatible with full email inputs.
 */
export function normalizeLoginEmail(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.includes('@')) return trimmed;
  const cleanUsername = trimmed.replace(/\s+/g, '');
  return `${cleanUsername}@${INTERNAL_LOGIN_DOMAIN}`;
}
