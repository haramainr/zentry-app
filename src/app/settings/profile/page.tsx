import { getCachedAuthContext } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import ProfileForm from "@/components/ProfileForm";
import Footer from "@/components/Footer";
import { formatDisplayUsername } from "@/lib/auth-identifier";

export default async function SettingsProfilePage() {
  const { supabase, user, profile } = await getCachedAuthContext();

  if (!user) {
    redirect("/login");
  }

  let supervisorName = "-";
  if (profile?.supervisor_id) {
    const { data: supervisor } = await supabase
      .from("users")
      .select("full_name")
      .eq("id", profile.supervisor_id)
      .single();
    if (supervisor) supervisorName = supervisor.full_name;
  }

  return (
    <div className="flex stack-mobile app-layout-wrapper" style={{ height: '100vh', maxHeight: '100vh', overflow: 'hidden', backgroundColor: 'var(--bg-color)', position: 'relative' }}>
      {/* We use Sidebar here but pass the role and profile so it knows what menu and user details to show */}
      <Sidebar role={profile?.role || 'Sales'} profile={profile} subscriptionEndDate={profile?.subscription_end_date} />

      <main style={{ flex: 1, height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', backgroundColor: '#F8FAFC' }}>
        <div className="animate-fade-in" style={{ maxWidth: '640px', width: '100%', margin: '0 auto', padding: 'clamp(14px, 3vw, 28px)', flex: 1 }}>
          <header style={{ marginBottom: '20px', paddingBottom: '14px', borderBottom: '1px solid #E2E8F0' }}>
            <h1 style={{ fontSize: 'clamp(1.25rem, 4vw, 1.6rem)', fontWeight: 800, color: '#0F172A', margin: 0 }}>Pengaturan Profil</h1>
            <p style={{ fontSize: '0.86rem', color: '#64748B', margin: '4px 0 0 0' }}>Kelola informasi akun Anda dan perbarui kata sandi.</p>
          </header>

          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: 'clamp(16px, 3vw, 22px)', marginBottom: '16px', boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)' }}>
            <h3 style={{ fontSize: '0.96rem', fontWeight: 700, color: '#0F172A', margin: '0 0 14px 0' }}>Informasi Akun</h3>
            <div className="grid-mobile-1" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px', fontSize: '0.9rem' }}>
              <div style={{ color: '#64748B' }}>Nama Lengkap</div>
              <div style={{ fontWeight: 600, color: '#0F172A' }}>{profile?.full_name}</div>
              
              <div style={{ color: '#64748B' }}>Username / Email</div>
              <div style={{ fontWeight: 600, color: '#0F172A', wordBreak: 'break-all' }}>{formatDisplayUsername(user.email)}</div>
              
              <div style={{ color: '#64748B' }}>Jabatan (Role)</div>
              <div style={{ fontWeight: 600, color: '#0F172A' }}>{profile?.role}</div>
              
              <div style={{ color: '#64748B' }}>Status Akun</div>
              <div style={{ fontWeight: 600, color: '#059669' }}>Aktif</div>

              {profile?.role === 'Sales' && (
                <>
                  <div style={{ color: '#64748B' }}>Leader (Supervisor)</div>
                  <div style={{ fontWeight: 600, color: '#0F172A' }}>{supervisorName}</div>
                </>
              )}
            </div>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: 'clamp(16px, 3vw, 22px)', boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)' }}>
            <h3 style={{ fontSize: '0.96rem', fontWeight: 700, color: '#0F172A', margin: '0 0 14px 0' }}>Keamanan</h3>
            <ProfileForm />
          </div>
        </div>
        <Footer />
      </main>
    </div>
  );
}
