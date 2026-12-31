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

/**
 * Strips the internal synthetic domain (@zentry.com) for cleaner UI display
 * while preserving explicit/external email domains.
 */
export function formatDisplayUsername(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const suffix = `@${INTERNAL_LOGIN_DOMAIN}`;
  if (trimmed.toLowerCase().endsWith(suffix)) {
    return trimmed.slice(0, -suffix.length);
  }
  return trimmed;
}
