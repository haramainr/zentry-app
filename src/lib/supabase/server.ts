import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { getDummyClient } from './dummy'
import { toSessionCookieOptions } from './cookie-options'

export async function createClient() {
  const cookieStore = await cookies()

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const isDummyEnv = supabaseUrl.includes('placeholder') || supabaseUrl.trim() === '';
  const isDummyAuth = cookieStore.get('dummy_auth')?.value === 'true' || isDummyEnv;
  
  if (isDummyAuth) {
    const dummyRole = cookieStore.get('dummy_role')?.value || 'Manager';
    const userIdCookie = cookieStore.get('dummy_user_id')?.value;
    const nameCookie = cookieStore.get('dummy_name')?.value;
    const decodedName = nameCookie ? decodeURIComponent(nameCookie) : undefined;
    const emailCookie = cookieStore.get('dummy_email')?.value;
    const decodedEmail = emailCookie ? decodeURIComponent(emailCookie) : undefined;
    return getDummyClient(dummyRole, userIdCookie, decodedName, decodedEmail) as any;
  }

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, toSessionCookieOptions(value, options))
            )
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  )
}

export interface CachedUserProfile {
  id?: string;
  full_name?: string;
  role?: 'Sales' | 'Leader' | 'Manager' | 'Developer' | 'Admin';
  supervisor_id?: string | null;
  subscription_status?: string | null;
  subscription_end_date?: string | null;
}

export const getCachedServerClient = cache(async () => {
  return createClient();
});

export const getCachedAuthContext = cache(async () => {
  const supabase = await getCachedServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, user: null, profile: null as CachedUserProfile | null };
  }

  const { data: profile } = await supabase
    .from('users')
    .select('id, full_name, role, supervisor_id, subscription_status, subscription_end_date')
    .eq('id', user.id)
    .single();

  return {
    supabase,
    user,
    profile: (profile || null) as CachedUserProfile | null,
  };
});
