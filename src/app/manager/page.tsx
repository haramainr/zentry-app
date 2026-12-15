import { getCachedAuthContext } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import ExportExcelButton from "@/components/ExportExcelButton";
import ManagerDashboardClient from "@/components/ManagerDashboardClient";
import ProfileDropdown from "@/components/ProfileDropdown";

export const dynamic = 'force-dynamic';

export default async function ManagerDashboardPage() {
  const { supabase, user, profile } = await getCachedAuthContext();

  if (!user) redirect("/login");

  if (profile?.role !== 'Manager' && profile?.role !== 'Developer') {
    redirect("/sales");
  }

  // Ambil semua submissions (kecuali draft) dan semua pengguna secara paralel
  const [{ data: submissions, error }, { data: allUsers }] = await Promise.all([
    supabase
      .from("submissions")
      .select("id, status_pemasangan, biaya_total, created_at, paket_layanan, sales_id")
      .eq("is_draft", false),
    supabase
      .from("users")
      .select("id, full_name, role, supervisor_id"),
  ]);

  if (error) {
    console.error("Error fetching all submissions:", error);
  }

  return (
    <div className="animate-fade-in" style={{ position: 'relative', minHeight: '100vh', padding: 'clamp(12px, 4vw, 32px)' }}>
      <header style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 className="h2" style={{ color: 'var(--text-primary)', margin: 0 }}>Executive Dashboard</h1>
          <p className="text-body" style={{ margin: 0, marginTop: '4px' }}>Ringkasan performa bisnis dan registrasi keseluruhan ZEntry.</p>
        </div>
        
        <div className="hidden-mobile">
          <ProfileDropdown profile={profile} />
        </div>
      </header>

      <ManagerDashboardClient 
        submissions={submissions || []} 
        role="Manager"
        currentUserId={user.id}
        usersList={allUsers || []}
      />
    </div>
  );
}
