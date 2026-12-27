"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { MessageSquare, CheckCircle, AlertTriangle, Lightbulb, Clock } from "lucide-react";

export default function DeveloperFeedbackPage() {
  const supabase = createClient();
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  const getCookie = (name: string) => {
    if (typeof document === 'undefined') return null;
    const value = "; " + document.cookie;
    const parts = value.split("; " + name + "=");
    if (parts.length === 2) return parts.pop()?.split(";").shift();
    return null;
  };

  useEffect(() => {
    fetchFeedbacks();
  }, []);

  const fetchFeedbacks = async () => {
    setLoading(true);
    
    if (getCookie('dummy_auth') === 'true') {
      setFeedbacks([
        { id: '1', user_name: 'Alfath (Sales)', user_role: 'Sales', type: 'Saran', message: 'Tampilan aplikasi sangat elegan dan profesional!', status: 'Resolved', created_at: new Date(Date.now() - 86400000).toISOString() },
        { id: '2', user_name: 'Akun Demo (Sales)', user_role: 'Sales', type: 'Kritik', message: 'Terkadang loading saat scan KTP agak lama.', status: 'In Progress', created_at: new Date().toISOString() },
        { id: '3', user_name: 'Bima (Manager)', user_role: 'Manager', type: 'Saran', message: 'Tolong tambahkan filter berdasarkan area.', status: 'New', created_at: new Date(Date.now() - 3600000).toISOString() }
      ]);
      setLoading(false);
      return;
    }

    const { data: fData, error } = await supabase
      .from('feedbacks')
      .select('*')
      .order('created_at', { ascending: false });

    if (fData) {
      const { data: usersData } = await supabase.from('users').select('id, full_name, role');
      const combined = fData.map((f: any) => {
        const user = usersData?.find((u: any) => u.id === f.user_id);
        return {
          ...f,
          user_name: user?.full_name || 'User Tidak Diketahui',
          user_role: user?.role || 'Unknown'
        };
      });
      setFeedbacks(combined);
    }
    setLoading(false);
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    if (getCookie('dummy_auth') === 'true') {
      setFeedbacks(feedbacks.map(f => f.id === id ? { ...f, status: newStatus } : f));
      return;
    }

    const { error } = await supabase
      .from('feedbacks')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      alert("Gagal memperbarui status: " + error.message);
    } else {
      fetchFeedbacks();
    }
  };

  const filteredFeedbacks = feedbacks.filter((f: any) => {
    const matchType = filterType === 'All' ? true : f.type === filterType;
    const matchStatus = filterStatus === 'All' ? true : f.status === filterStatus;
    return matchType && matchStatus;
  });

  return (
    <div className="animate-fade-in" style={{ padding: 'clamp(12px, 3vw, 28px)', flex: 1, minWidth: 0 }}>
      <header style={{ marginBottom: 'clamp(14px, 3vw, 24px)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 className="h2" style={{ color: '#FAFAFA', display: 'flex', alignItems: 'center', gap: '10px', margin: 0, fontSize: 'clamp(1.25rem, 4vw, 1.75rem)' }}>
            <MessageSquare size={22} color="#A1A1AA" />
            Data Kritik &amp; Saran
          </h1>
          <p style={{ color: '#A1A1AA', margin: '6px 0 0 0', fontSize: '0.86rem' }}>Pantau masukan, saran, dan kritik dari seluruh karyawan.</p>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="grid-mobile-1" style={{ backgroundColor: '#111114', padding: 'clamp(12px, 2.5vw, 16px)', borderRadius: '10px', border: '1px solid #27272A', marginBottom: 'clamp(14px, 3vw, 24px)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 240px))', gap: '10px' }}>
        <select 
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          style={{ padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none', width: '100%', fontSize: '0.86rem' }}
        >
          <option value="All">Semua Kategori</option>
          <option value="Saran">Saran &amp; Masukan</option>
          <option value="Kritik">Kritik / Laporan</option>
        </select>
        
        <select 
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          style={{ padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none', width: '100%', fontSize: '0.86rem' }}
        >
          <option value="All">Semua Status</option>
          <option value="New">New (Baru)</option>
          <option value="In Progress">In Progress (Diproses)</option>
          <option value="Resolved">Resolved (Selesai)</option>
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {loading ? (
          <div style={{ color: '#A1A1AA', textAlign: 'center', padding: '40px' }}>Memuat data feedback...</div>
        ) : filteredFeedbacks.length === 0 ? (
          <div style={{ color: '#71717A', textAlign: 'center', padding: '40px', backgroundColor: '#111114', borderRadius: '10px', border: '1px solid #27272A' }}>
            Tidak ada pesan yang ditemukan.
          </div>
        ) : filteredFeedbacks.map((f: any) => (
          <div key={f.id} style={{ 
            backgroundColor: '#111114', borderRadius: '10px', border: '1px solid #27272A', overflow: 'hidden',
            borderLeft: `3px solid ${f.type === 'Kritik' ? '#EF4444' : '#52525B'}`
          }}>
            <div style={{ padding: 'clamp(12px, 3vw, 16px) clamp(14px, 3vw, 20px)', borderBottom: '1px solid #27272A', backgroundColor: '#0C0C0E', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 200px' }}>
                {f.type === 'Kritik' ? (
                  <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.14)', border: '1px solid rgba(239, 68, 68, 0.25)', padding: '8px', borderRadius: '8px', flexShrink: 0 }}>
                    <AlertTriangle size={16} color="#F87171" />
                  </div>
                ) : (
                  <div style={{ backgroundColor: '#18181B', border: '1px solid #27272A', padding: '8px', borderRadius: '8px', flexShrink: 0 }}>
                    <Lightbulb size={16} color="#A1A1AA" />
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ color: '#FAFAFA', fontWeight: 600, fontSize: '0.94rem', wordBreak: 'break-word' }}>{f.user_name}</div>
                  <div style={{ color: '#71717A', fontSize: '0.78rem' }}>{f.user_role} &bull; {new Date(f.created_at).toLocaleString('id-ID')}</div>
                </div>
              </div>
              
              <div className="mobile-full-width" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ 
                  display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 600, padding: '5px 10px', borderRadius: '6px',
                  backgroundColor: f.status === 'Resolved' ? 'rgba(16, 185, 129, 0.1)' : f.status === 'In Progress' ? 'rgba(245, 158, 11, 0.1)' : '#18181B',
                  border: '1px solid #27272A',
                  color: f.status === 'Resolved' ? '#34D399' : f.status === 'In Progress' ? '#FBBF24' : '#A1A1AA'
                }}>
                  {f.status === 'Resolved' ? <CheckCircle size={13}/> : f.status === 'In Progress' ? <Clock size={13}/> : <div style={{width:'7px', height:'7px', borderRadius:'50%', backgroundColor:'#71717A'}}></div>}
                  {f.status}
                </span>

                <select 
                  value={f.status}
                  onChange={(e) => handleUpdateStatus(f.id, e.target.value)}
                  style={{ flex: '1 1 130px', padding: '6px 10px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none', fontSize: '0.82rem' }}
                >
                  <option value="New">Set: New</option>
                  <option value="In Progress">Set: In Progress</option>
                  <option value="Resolved">Set: Resolved</option>
                </select>
              </div>
            </div>
            
            <div style={{ padding: 'clamp(14px, 3vw, 18px) clamp(14px, 3vw, 20px)', color: '#E4E4E7', lineHeight: '1.6', fontSize: '0.9rem', wordBreak: 'break-word' }}>
              {f.message}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
