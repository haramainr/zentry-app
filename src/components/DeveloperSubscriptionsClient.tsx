"use client";

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { CheckCircle, XCircle } from 'lucide-react';
import { addDaysWibIso } from '@/lib/subscription-date';

export default function DeveloperSubscriptionsClient() {
  const supabase = createClient();
  const [users, setUsers] = useState<any[]>([]);
  const [durations, setDurations] = useState<{ [key: string]: number }>({});
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('users')
      .select('id, full_name, email, role, subscription_status, subscription_end_date, created_at')
      .order('created_at', { ascending: false });
    
    if (data) setUsers(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const activateUser = async (userId: string, days: number) => {
    if (!confirm(`Aktifkan akun ini selama ${days} hari?`)) return;
    
    const expiryIso = addDaysWibIso(days);
    
    const { error } = await supabase
      .from('users')
      .update({ 
        subscription_status: 'Active',
        subscription_end_date: expiryIso
      })
      .eq('id', userId);
      
    if (error) {
      alert("Gagal mengaktifkan user: " + error.message);
    } else {
      alert("User berhasil diaktifkan!");
      fetchUsers();
    }
  };

  if (loading) return <div style={{ color: '#94A3B8' }}>Loading users...</div>;

  const pendingUsers = users.filter(u => u.subscription_status !== 'Active' && u.role !== 'Developer');
  const activeUsers = users.filter(u => u.subscription_status === 'Active' && u.role !== 'Developer');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Pending Users */}
      <div>
        <h4 style={{ margin: '0 0 12px 0', color: '#FAFAFA', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#F59E0B' }}></span>
          Menunggu Aktivasi ({pendingUsers.length})
        </h4>
        <div style={{ backgroundColor: '#09090B', borderRadius: '10px', overflow: 'hidden', border: '1px solid #27272A' }}>
          {pendingUsers.length === 0 ? (
            <div style={{ padding: '16px', color: '#71717A', textAlign: 'center' }}>Tidak ada user pending</div>
          ) : (
            <>
              <div className="hidden-mobile" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #27272A', backgroundColor: '#111114' }}>
                      <th style={{ padding: '12px', color: '#A1A1AA' }}>Nama / Email</th>
                      <th style={{ padding: '12px', color: '#A1A1AA' }}>Role</th>
                      <th style={{ padding: '12px', textAlign: 'right', color: '#A1A1AA' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingUsers.map(u => (
                      <tr key={u.id} style={{ borderBottom: '1px solid #18181B' }}>
                        <td style={{ padding: '12px' }}>
                          <div style={{ color: '#FAFAFA', fontWeight: 500 }}>{u.full_name}</div>
                          <div style={{ color: '#71717A', fontSize: '0.8rem' }}>{u.email}</div>
                        </td>
                        <td style={{ padding: '12px', color: '#E4E4E7' }}>{u.role}</td>
                        <td style={{ padding: '12px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                            <select 
                              value={durations[u.id] || 30} 
                              onChange={(e) => setDurations({...durations, [u.id]: parseInt(e.target.value)})}
                              style={{ backgroundColor: '#18181B', color: '#FAFAFA', border: '1px solid #27272A', borderRadius: '6px', padding: '5px 8px', fontSize: '0.8rem', outline: 'none' }}
                            >
                              <option value={7}>7 Hari</option>
                              <option value={30}>30 Hari</option>
                              <option value={90}>3 Bulan</option>
                              <option value={180}>6 Bulan</option>
                              <option value={365}>1 Tahun</option>
                            </select>
                            <button 
                              onClick={() => activateUser(u.id, durations[u.id] || 30)}
                              style={{ backgroundColor: '#FAFAFA', color: '#09090B', fontWeight: 600, border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem' }}
                            >
                              Aktifkan
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="hidden-desktop" style={{ display: 'flex', flexDirection: 'column' }}>
                {pendingUsers.map((u, idx) => (
                  <div key={u.id} style={{ padding: '12px 14px', borderBottom: idx === pendingUsers.length - 1 ? 'none' : '1px solid #18181B', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ color: '#FAFAFA', fontWeight: 600, fontSize: '0.9rem', wordBreak: 'break-word' }}>{u.full_name}</div>
                        <div style={{ color: '#71717A', fontSize: '0.76rem', wordBreak: 'break-all' }}>{u.email}</div>
                      </div>
                      <span style={{ fontSize: '0.74rem', color: '#E4E4E7', backgroundColor: '#18181B', border: '1px solid #27272A', padding: '2px 8px', borderRadius: '6px', flexShrink: 0 }}>
                        {u.role}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <select 
                        value={durations[u.id] || 30} 
                        onChange={(e) => setDurations({...durations, [u.id]: parseInt(e.target.value)})}
                        style={{ flex: 1, backgroundColor: '#18181B', color: '#FAFAFA', border: '1px solid #27272A', borderRadius: '6px', padding: '8px 10px', fontSize: '0.82rem', outline: 'none' }}
                      >
                        <option value={7}>7 Hari</option>
                        <option value={30}>30 Hari</option>
                        <option value={90}>3 Bulan</option>
                        <option value={180}>6 Bulan</option>
                        <option value={365}>1 Tahun</option>
                      </select>
                      <button 
                        onClick={() => activateUser(u.id, durations[u.id] || 30)}
                        style={{ backgroundColor: '#FAFAFA', color: '#09090B', fontWeight: 600, border: 'none', padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.82rem' }}
                      >
                        Aktifkan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Active Users Summary */}
      <div>
        <h4 style={{ margin: '0 0 12px 0', color: '#FAFAFA', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10B981' }}></span>
          User Aktif ({activeUsers.length})
        </h4>
        <div style={{ backgroundColor: '#09090B', borderRadius: '10px', padding: '16px', border: '1px solid #27272A' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {activeUsers.map(u => (
              <div key={u.id} style={{ backgroundColor: '#141417', padding: '4px 12px', borderRadius: '16px', fontSize: '0.8rem', color: '#E4E4E7', border: '1px solid #27272A' }}>
                {u.email}
              </div>
            ))}
            {activeUsers.length === 0 && <span style={{ color: '#71717A' }}>Belum ada user aktif</span>}
          </div>
        </div>
      </div>

    </div>
  );
}
