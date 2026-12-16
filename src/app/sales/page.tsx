import { getCachedAuthContext } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, Camera } from "lucide-react";
import SalesDashboardClient from "@/components/SalesDashboardClient";
import ProfileDropdown from "@/components/ProfileDropdown";

export const dynamic = 'force-dynamic';

export default async function SalesDashboard() {
  const { supabase, user, profile } = await getCachedAuthContext();

  if (!user) {
    redirect("/login");
  }

  // Jika nyasar ke halaman sales tapi rolenya bukan sales, kembalikan ke tempat yang benar
  if (profile?.role === 'Developer') {
    redirect("/developer");
  } else if (profile?.role === 'Manager' || profile?.role === 'Admin') {
    redirect("/manager");
  } else if (profile?.role === 'Leader') {
    redirect("/leader");
  }

  const { data: submissions } = await supabase
    .from("submissions")
    .select("id, status_pemasangan, biaya_total, created_at, paket_layanan, paket_spec, promo, is_draft, nama_lengkap")
    .eq("sales_id", user.id)
    .order('created_at', { ascending: false });

  const sentSubmissions = submissions?.filter(s => !s.is_draft) || [];
  const draftSubmissions = submissions?.filter(s => s.is_draft) || [];

  const stats = {
    totalRegistrations: sentSubmissions.length,
    drafts: draftSubmissions.length,
    totalRevenue: sentSubmissions.reduce((sum, current) => sum + Number(current.biaya_total || 0), 0),
  };

  const usersList = [
    { id: user.id, full_name: profile?.full_name || '', role: 'Sales', supervisor_id: null }
  ];

  return (
    <div className="animate-fade-in" style={{ position: 'relative', minHeight: '100vh' }}>
      
      <div style={{ padding: 'clamp(14px, 3vw, 28px)' }}>
        <header style={{ 
          marginBottom: '20px', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          flexWrap: 'wrap', 
          gap: '14px',
          paddingBottom: '18px',
          borderBottom: '1px solid #E2E8F0'
        }}>
          <div>
            <h1 style={{ fontSize: 'clamp(1.25rem, 3vw, 1.55rem)', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.4px' }}>
              Ringkasan Penjualan
            </h1>
            <p style={{ fontSize: '0.85rem', color: '#64748B', margin: 0, marginTop: '3px', fontWeight: 500 }}>
              {profile?.full_name || 'Sales Zentry'}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <Link
              href="/timestamp"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 14px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#0F172A',
                fontSize: '0.82rem',
                fontWeight: 600,
                textDecoration: 'none',
                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.05)',
              }}
            >
              <Camera size={15} color="#475569" />
              <span>Timestamp Foto</span>
            </Link>
            <Link
              href="/sales/form"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 16px',
                borderRadius: '8px',
                border: '1px solid #0F172A',
                backgroundColor: '#0F172A',
                color: '#FFFFFF',
                fontSize: '0.82rem',
                fontWeight: 700,
                textDecoration: 'none',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.16)',
              }}
            >
              <Plus size={15} />
              <span>Pendaftaran Baru</span>
            </Link>
            <div className="hidden-mobile">
              <ProfileDropdown profile={profile} />
            </div>
          </div>
        </header>

        <SalesDashboardClient 
          submissions={submissions || []} 
          role="Sales" 
          currentUserId={user.id} 
          usersList={usersList} 
        />
      </div>
    </div>
  );
}
