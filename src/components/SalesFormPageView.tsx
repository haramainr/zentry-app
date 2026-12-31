import FormWizard from "@/components/FormWizard";
import { getCachedAuthContext } from "@/lib/supabase/server";

export default async function SalesFormPageView({
  searchParams,
  isJmsMode = false,
}: {
  searchParams: Promise<{ draft_id?: string }>;
  isJmsMode?: boolean;
}) {
  const [{ supabase, user, profile }, resolvedParams] = await Promise.all([
    getCachedAuthContext(),
    searchParams,
  ]);

  let draftData: any = null;
  let caeName = '';
  let tlName = '';
  let isManualTl = false;

  const [tlRes, draftRes] = await Promise.all([
    user && profile?.supervisor_id
      ? supabase.from('users').select('full_name').eq('id', profile.supervisor_id).single()
      : Promise.resolve({ data: null }),
    resolvedParams.draft_id
      ? supabase.from("submissions").select("*").eq("id", resolvedParams.draft_id).single()
      : Promise.resolve({ data: null }),
  ]);

  if (user) {
    isManualTl = user.user_metadata?.manual_tl === true || user.email === 'custom_sales@zentry.com';
    if (profile) {
      caeName = profile.full_name || '';
      if (profile.role === 'Sales' || user.email === 'ayi_cro@zentry.com' || user.email?.includes('sales')) {
        caeName = '';
      }
      if (tlRes.data) {
        tlName = tlRes.data.full_name;
      }

      if (!tlName) {
        tlName = 'Windih Niswanti Yanna';
      }

      if (user.email === 'demo_sales@zentry.com') {
        tlName = '';
      } else if (user.email === 'alfath_sales@zentry.com') {
        tlName = 'Alfath Nugraha N. A.';
      } else if (user.email === 'iz_sales@zentry.com') {
        tlName = 'Iz Timisela';
      } else if (user.email === 'bima_sales@zentry.com') {
        tlName = 'Bima Giri Pangestu';
      } else if (user.email === 'fachry_sales@zentry.com') {
        tlName = 'Fachry Suryari';
      } else if (user.email === 'ramadhani_sales@zentry.com') {
        tlName = 'Ramadhani Alvian Sandy';
      } else if (user.email === 'parulian_sales@zentry.com') {
        tlName = 'Parulian Butar Butar';
      } else if (user.email === 'ayi_cro@zentry.com') {
        tlName = 'Muhammad Ayi N. H.';
      }
    }

    if (isManualTl) {
      caeName = '';
      tlName = '';
    }
  }

  if (draftRes.data) {
    draftData = draftRes.data;
  }

  let draftArea = '';
  if (draftData?.vas) {
    try {
      const decoded = JSON.parse(draftData.vas);
      if (decoded && typeof decoded === 'object' && !Array.isArray(decoded)) {
        draftArea = decoded.area || '';
      }
    } catch {}
  }
  const effectiveJmsMode = isJmsMode || ['PIK 1 JMS', 'PIK 2 JMS', 'Golf Island', 'SOHO'].includes(draftArea);

  const pageTitle = draftData
    ? "Melanjutkan Draft Pendaftaran"
    : effectiveJmsMode
      ? "Formulir Pendaftaran Khusus Area PIK"
      : "Formulir Pendaftaran Pelanggan";

  const pageSubtitle = draftData
    ? "Lanjutkan pengisian form yang tersimpan. Tanda tangan Anda akan terlampir di akhir."
    : effectiveJmsMode
      ? "Khusus area PIK 1 JMS, PIK 2 JMS, Golf Island, dan SOHO — otomatis menghasilkan Form CBN dan Form JMS."
      : isManualTl
        ? "Lengkapi 6 langkah pendaftaran berikut. Nama & TTD Sales serta Team Leader diisi manual di langkah akhir."
        : "Lengkapi 6 langkah pendaftaran berikut. Tanda tangan Anda dan Leader akan terlampir otomatis di dokumen akhir.";

  return (
    <div className="animate-fade-in" style={{ padding: 'clamp(10px, 2.5vw, 28px)', backgroundColor: '#F8FAFC', minHeight: '100vh' }}>
      <header style={{ marginBottom: 'clamp(10px, 2.5vw, 24px)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.15rem, 4vw, 1.65rem)', fontWeight: 800, color: '#0F172A', margin: 0, lineHeight: 1.2 }}>
            {pageTitle}
          </h1>
          <p className="hidden-mobile" style={{ fontSize: '0.9rem', color: '#64748B', margin: 0, marginTop: '4px', lineHeight: 1.45 }}>
            {pageSubtitle}
          </p>
        </div>
      </header>

      <FormWizard
        key={`${effectiveJmsMode ? 'jms' : 'std'}-${draftData?.id || 'new'}`}
        initialData={draftData}
        caeName={caeName}
        tlName={tlName}
        isManualTl={isManualTl}
        isJmsMode={effectiveJmsMode}
      />
    </div>
  );
}
