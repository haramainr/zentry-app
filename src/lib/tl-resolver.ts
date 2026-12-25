import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  WINDIH_SIGNATURE,
  ALFATH_SIGNATURE,
  IZ_SIGNATURE,
  BIMA_SIGNATURE,
  FACHRY_SIGNATURE,
  RAMADHANI_SIGNATURE,
  PARULIAN_SIGNATURE,
  AYI_SIGNATURE,
} from '@/lib/locked-signatures';

export interface ResolvedTeamLeader {
  leaderFullName: string;
  leaderSignatureBase64: string | null;
}

const stripDataUrlPrefix = (val: string) =>
  val.replace(/^data:image\/\w+;base64,/, '');

/**
 * Resolves the effective Team Leader name and signature image (base64)
 * for the authenticated sales user, matching Zentry's manual-TL, DB supervisor,
 * and legacy account override rules.
 */
export async function resolveTeamLeader(
  supabase: SupabaseClient,
  user: User | null,
  body?: { leaderNameManual?: unknown; leaderSignatureManual?: unknown }
): Promise<ResolvedTeamLeader> {
  if (!user) {
    return { leaderFullName: '', leaderSignatureBase64: null };
  }

  const isManualTlAccount =
    user.user_metadata?.manual_tl === true || user.email === 'custom_sales@zentry.com';

  if (isManualTlAccount) {
    const leaderFullName =
      typeof body?.leaderNameManual === 'string' ? body.leaderNameManual.trim() : '';
    const leaderSignatureBase64 =
      typeof body?.leaderSignatureManual === 'string' &&
      body.leaderSignatureManual.trim() !== ''
        ? stripDataUrlPrefix(body.leaderSignatureManual)
        : null;
    return { leaderFullName, leaderSignatureBase64 };
  }

  let leaderSignatureBase64: string | null = WINDIH_SIGNATURE;
  let leaderFullName = 'Windih Niswanti Yanna';

  const { data: userProfile } = await supabase
    .from('users')
    .select('supervisor_id')
    .eq('id', user.id)
    .maybeSingle();

  if (userProfile?.supervisor_id) {
    const { data: tlUser } = await supabase
      .from('users')
      .select('full_name')
      .eq('id', userProfile.supervisor_id)
      .maybeSingle();
    if (tlUser?.full_name) {
      leaderFullName = tlUser.full_name;
    }

    const { data: tlSig } = await supabase
      .from('signatures')
      .select('signature_url')
      .eq('user_id', userProfile.supervisor_id)
      .maybeSingle();
    if (tlSig?.signature_url) {
      leaderSignatureBase64 = stripDataUrlPrefix(tlSig.signature_url);
    }
  }

  const legacyOverrides: Record<string, ResolvedTeamLeader> = {
    'demo_sales@zentry.com': { leaderFullName: '', leaderSignatureBase64: null },
    'alfath_sales@zentry.com': {
      leaderFullName: 'Alfath Nugraha N. A.',
      leaderSignatureBase64: ALFATH_SIGNATURE,
    },
    'iz_sales@zentry.com': {
      leaderFullName: 'Iz Timisela',
      leaderSignatureBase64: IZ_SIGNATURE,
    },
    'fachry_sales@zentry.com': {
      leaderFullName: 'Fachry Suryari',
      leaderSignatureBase64: FACHRY_SIGNATURE,
    },
    'ramadhani_sales@zentry.com': {
      leaderFullName: 'Ramadhani Alvian Sandy',
      leaderSignatureBase64: RAMADHANI_SIGNATURE,
    },
    'parulian_sales@zentry.com': {
      leaderFullName: 'Parulian Butar Butar',
      leaderSignatureBase64: PARULIAN_SIGNATURE,
    },
    'bima_sales@zentry.com': {
      leaderFullName: 'Bima Giri Pangestu',
      leaderSignatureBase64: BIMA_SIGNATURE,
    },
    'ayi_cro@zentry.com': {
      leaderFullName: 'Muhammad Ayi N. H.',
      leaderSignatureBase64: AYI_SIGNATURE,
    },
  };

  if (user.email && user.email in legacyOverrides) {
    return legacyOverrides[user.email];
  }

  return { leaderFullName, leaderSignatureBase64 };
}
