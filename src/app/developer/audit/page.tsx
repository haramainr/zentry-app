import { getCachedAuthContext } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Clock, UserPlus, FileText, CheckCircle, Save } from "lucide-react";

export default async function AuditLogPage() {
  const { supabase, user, profile } = await getCachedAuthContext();

  if (!user) redirect("/login");

  if (profile?.role !== 'Developer') {
    redirect("/sales");
  }

  // Ambil data Users dan Submissions secara paralel
  const [{ data: usersData }, { data: submissionsData }] = await Promise.all([
    supabase
      .from('users')
      .select('id, full_name, role, created_at'),
    supabase
      .from('submissions')
      .select('id, nama_lengkap, is_draft, status_pemasangan, created_at, updated_at, sales:users(full_name)'),
  ]);

  // 3. Gabungkan dan bentuk menjadi array of logs
  let logs: any[] = [];

  // Log: Pembuatan Akun Baru
  if (usersData) {
    usersData.forEach((u: any) => {
      logs.push({
        id: `user_${u.id}`,
        timestamp: new Date(u.created_at).getTime(),
        dateStr: u.created_at,
        type: 'user_register',
        actor: u.full_name,
        target: `Role awal: ${u.role}`,
        action: 'Mendaftar akun baru ke sistem ZEntry',
        icon: <UserPlus size={18} color="#A78BFA" />,
        bgColor: 'rgba(139, 92, 246, 0.2)'
      });
    });
  }

  // Log: Pembuatan Submission (PDF / Draft)
  if (submissionsData) {
    submissionsData.forEach((sub: any) => {
      const salesName = (sub.sales as any)?.full_name || 'Sales Tidak Diketahui';
      
      // Jika draft, gunakan updated_at karena created_at mungkin lama
      // Sebenarnya idealnya kita catat 2 log (saat created, dan saat generated).
      // Untuk kesederhanaan, kita ambil state terakhir saja berdasarkan is_draft
      
      if (sub.is_draft) {
        logs.push({
          id: `draft_${sub.id}`,
          timestamp: new Date(sub.updated_at).getTime(),
          dateStr: sub.updated_at,
          type: 'save_draft',
          actor: salesName,
          target: sub.nama_lengkap,
          action: 'Menyimpan draft form pendaftaran',
          icon: <Save size={18} color="#FBBF24" />,
          bgColor: 'rgba(251, 191, 36, 0.2)'
        });
      } else {
        logs.push({
          id: `submit_${sub.id}`,
          timestamp: new Date(sub.created_at).getTime(), // atau updated_at saat generate
          dateStr: sub.created_at,
          type: 'generate_pdf',
          actor: salesName,
          target: sub.nama_lengkap,
          action: 'Membuat pendaftaran resmi & Generate PDF',
          icon: <FileText size={18} color="#34D399" />,
          bgColor: 'rgba(16, 185, 129, 0.2)'
        });
        
        // Log ekstra jika statusnya sudah terlaksana (instalasi selesai)
        if (sub.status_pemasangan === 'Terlaksana') {
          logs.push({
            id: `install_${sub.id}`,
            timestamp: new Date(sub.updated_at).getTime() + 1000, // asumsikan setelah created
            dateStr: sub.updated_at,
            type: 'install_success',
            actor: 'System / Teknisi',
            target: sub.nama_lengkap,
            action: 'Instalasi pelanggan selesai (Terlaksana)',
            icon: <CheckCircle size={18} color="#60A5FA" />,
            bgColor: 'rgba(59, 130, 246, 0.2)'
          });
        }
      }
    });
  }

  // 4. Urutkan berdasarkan waktu terbaru (Descending)
  logs.sort((a, b) => b.timestamp - a.timestamp);

  const formatWaktu = (isoString: string) => {
    return new Date(isoString).toLocaleString('id-ID', {
      day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  };

  return (
    <div className="animate-fade-in" style={{ padding: 'clamp(12px, 3vw, 28px)', flex: 1, minWidth: 0 }}>
      <header style={{ marginBottom: 'clamp(14px, 3vw, 24px)' }}>
        <h1 className="h2" style={{ color: '#FAFAFA', margin: 0, fontSize: 'clamp(1.25rem, 4vw, 1.75rem)' }}>Audit Log (Aktivitas Sistem)</h1>
        <p style={{ color: '#A1A1AA', margin: '6px 0 0 0', fontSize: '0.86rem' }}>Jejak rekam aktivitas registrasi dan pembuatan akun secara real-time.</p>
      </header>

      <div style={{ backgroundColor: '#111114', borderRadius: '10px', border: '1px solid #27272A', padding: 'clamp(12px, 3vw, 24px)' }}>
        {logs.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#71717A', padding: '40px 0' }}>
            Belum ada aktivitas terekam di sistem.
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            {/* Garis Vertikal Timeline tepat di tengah ikon 34px (left: 16px) */}
            <div style={{ position: 'absolute', left: '16px', top: '12px', bottom: '12px', width: '2px', backgroundColor: '#27272A' }}></div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {logs.slice(0, 100).map((log) => ( // Tampilkan maksimal 100 log terbaru
                <div key={log.id} style={{ display: 'flex', gap: 'clamp(10px, 2.5vw, 16px)', position: 'relative', zIndex: 1, alignItems: 'flex-start' }}>
                  {/* Icon Log */}
                  <div style={{ 
                    width: '34px', height: '34px', borderRadius: '50%', 
                    backgroundColor: log.bgColor, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0, border: '3px solid #111114' 
                  }}>
                    {log.icon}
                  </div>
                  
                  {/* Konten Log */}
                  <div style={{ flex: 1, minWidth: 0, backgroundColor: '#09090B', padding: '12px 14px', borderRadius: '8px', border: '1px solid #27272A' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', gap: '4px 8px', flexWrap: 'wrap' }}>
                      <span style={{ color: '#FAFAFA', fontWeight: 600, fontSize: '0.9rem', wordBreak: 'break-word' }}>{log.actor}</span>
                      <span style={{ color: '#71717A', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={12} /> {formatWaktu(log.dateStr)}
                      </span>
                    </div>
                    <div style={{ color: '#D4D4D8', fontSize: '0.85rem', lineHeight: 1.45, wordBreak: 'break-word' }}>
                      {log.action} <span style={{ color: '#A1A1AA', fontStyle: 'italic' }}>({log.target})</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
