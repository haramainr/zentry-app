import { createBrowserClient } from '@supabase/ssr'
import { getDummyClient } from './dummy'
import { toSessionCookieOptions } from './cookie-options'

let dummyClientInstance: any = null;
let dummyClientRole: string = '';

function getBrowserCookies(): { name: string; value: string }[] {
  if (typeof document === 'undefined' || !document.cookie) return [];
  return document.cookie.split(';').flatMap((part) => {
    const idx = part.indexOf('=');
    if (idx <= 0) return [];
    const rawName = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      return [{ name: decodeURIComponent(rawName), value: decodeURIComponent(rawVal) }];
    } catch {
      return [{ name: rawName, value: rawVal }];
    }
  });
}

function setBrowserSessionCookies(
  cookiesToSet: { name: string; value: string; options?: any }[]
) {
  if (typeof document === 'undefined') return;
  cookiesToSet.forEach(({ name, value, options }) => {
    const opts = toSessionCookieOptions(value, options) || {};
    const parts = [`${encodeURIComponent(name)}=${encodeURIComponent(value)}`];
    parts.push(`Path=${opts.path || '/'}`);
    if (opts.domain) parts.push(`Domain=${opts.domain}`);
    if (typeof opts.maxAge === 'number') parts.push(`Max-Age=${Math.floor(opts.maxAge)}`);
    if (opts.expires instanceof Date) parts.push(`Expires=${opts.expires.toUTCString()}`);
    if (opts.sameSite) {
      const s = opts.sameSite === true ? 'Strict' : String(opts.sameSite);
      parts.push(`SameSite=${s.charAt(0).toUpperCase() + s.slice(1)}`);
    }
    if (opts.secure) parts.push('Secure');
    document.cookie = parts.join('; ');
  });
}

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const isDummyEnv = supabaseUrl.includes('placeholder') || supabaseUrl.trim() === '';
  
  if ((typeof document !== 'undefined' && document.cookie.includes('dummy_auth=true')) || isDummyEnv) {
    let role = 'Manager';
    if (typeof document !== 'undefined') {
      const roleMatch = document.cookie.match(/dummy_role=([^;]+)/);
      if (roleMatch) role = decodeURIComponent(roleMatch[1]);
    }
    
    if (!dummyClientInstance || dummyClientRole !== role) {
      dummyClientInstance = getDummyClient(role);
      dummyClientRole = role;
    }
    
    return dummyClientInstance as any;
  }

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return getBrowserCookies();
        },
        setAll(cookiesToSet) {
          setBrowserSessionCookies(cookiesToSet);
        },
      },
    }
  )
}
