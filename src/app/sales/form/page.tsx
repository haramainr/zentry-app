import FormWizard from "@/components/FormWizard";
import { createClient } from "@/lib/supabase/server";

export default async function SalesFormPage({
  searchParams,
}: {
  searchParams: Promise<{ draft_id?: string }>
}) {
  const supabase = await createClient();
  let draftData: any = null;
  let caeName = '';
  let tlName = '';
  let isManualTl = false;

  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    isManualTl = user.user_metadata?.manual_tl === true || user.email === 'custom_sales@zentry.com';
    const { data: profile } = await supabase.from('users').select('full_name, supervisor_id').eq('id', user.id).single();
    if (profile) {
      caeName = profile.full_name;
      if (user.email === 'ayi_cro@zentry.com' || user.email?.includes('sales')) {
        caeName = '';
      }
      if (profile.supervisor_id) {
        const { data: tlProfile } = await supabase.from('users').select('full_name').eq('id', profile.supervisor_id).single();
        if (tlProfile) {
          tlName = tlProfile.full_name;
        }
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

  const resolvedParams = await searchParams;

  if (resolvedParams.draft_id) {
    const { data } = await supabase
      .from("submissions")
      .select("*")
      .eq("id", resolvedParams.draft_id)
      .single();
      
    if (data) {
      draftData = data;
    }
  }

  return (
    <div className="animate-fade-in" style={{ padding: 'clamp(12px, 3vw, 32px)', backgroundColor: '#F8FAFC', minHeight: '100vh' }}>
      <header style={{ marginBottom: 'clamp(14px, 3vw, 32px)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.25rem, 4vw, 1.75rem)', fontWeight: 800, color: '#0F172A', margin: 0, lineHeight: 1.25 }}>
            {draftData ? "Melanjutkan Draft Pendaftaran" : "Formulir Pendaftaran Pelanggan"}
          </h1>
          <p style={{ fontSize: 'clamp(0.825rem, 2.5vw, 0.95rem)', color: '#64748B', margin: 0, marginTop: '4px', lineHeight: 1.45 }}>
            {draftData 
              ? "Lanjutkan pengisian form yang tersimpan. Tanda tangan Anda akan terlampir di akhir."
              : isManualTl
                ? "Lengkapi 6 langkah pendaftaran berikut. Nama & TTD Sales serta Team Leader diisi manual di langkah akhir."
                : "Lengkapi 6 langkah pendaftaran berikut. Tanda tangan Anda dan Leader akan terlampir otomatis di dokumen akhir."}
          </p>
        </div>
      </header>
      
      {/* Multi-step Form Wizard with 2-Column Layout */}
      <FormWizard key={draftData?.id || 'new'} initialData={draftData} caeName={caeName} tlName={tlName} isManualTl={isManualTl} />
    </div>
  );
}
