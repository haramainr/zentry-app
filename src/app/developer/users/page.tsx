"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayUsername } from "@/lib/auth-identifier";
import { toWibDateInputValue, endOfDayWibFromDateStr, addDaysWibDateStr, addDaysWibIso } from "@/lib/subscription-date";
import { UserCog, Edit, Trash2, Search, Save, X, Shield, Users, Plus, Upload, KeyRound, RefreshCw, Copy, Check, Eye, EyeOff } from "lucide-react";
import { createPortal } from "react-dom";
import { useRef } from "react";

export default function UserManagementPage() {
  const supabase = createClient();
  
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [searchTerm, setSearchTerm] = useState("");
  
  // NEW STATES
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSigModal, setShowSigModal] = useState(false);
  const [selectedUserForSig, setSelectedUserForSig] = useState<any>(null);
  const [createForm, setCreateForm] = useState({ fullName: "", email: "", password: "", role: "Sales", supervisorId: "" });
  const [creating, setCreating] = useState(false);
  
  // State khusus Akun Sales TL
  const [createMode, setCreateMode] = useState<'TL_SALES' | 'STANDARD'>('TL_SALES');
  const [tlSalesForm, setTlSalesForm] = useState({
    tlFullName: "",
    salesEmail: "",
    salesPassword: "",
    salesFullName: ""
  });
  const [tlSigBase64, setTlSigBase64] = useState<string | null>(null);
  const tlSigFileInputRef = useRef<HTMLInputElement>(null);

  const handleTlSigUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) {
          setTlSigBase64(ev.target.result.toString());
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateTlSalesUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tlSigBase64) {
      if (!confirm("Tanda tangan TL belum diunggah. Apakah yakin ingin lanjut tanpa tanda tangan TL (bisa diunggah nanti)?")) {
        return;
      }
    }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_TL_SALES_ACCOUNT",
          payload: {
            ...tlSalesForm,
            tlSignatureBase64: tlSigBase64
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        alert("Akun Sales TL berhasil dibuat dan langsung aktif!");
        setShowCreateModal(false);
        setTlSalesForm({ tlFullName: "", salesEmail: "", salesPassword: "", salesFullName: "" });
        setTlSigBase64(null);
        fetchUsers();
      } else {
        alert(data.error || "Gagal membuat akun Sales TL");
      }
    } catch (e: any) {
      alert("Error: " + e.message);
    } finally {
      setCreating(false);
    }
  };
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sigBase64, setSigBase64] = useState<string | null>(null);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CREATE_USER", payload: createForm })
      });
      const data = await res.json();
      if (data.success) {
        setShowCreateModal(false);
        setCreateForm({ fullName: "", email: "", password: "", role: "Sales", supervisorId: "" });
        fetchUsers();
      } else {
        alert(data.error || "Gagal membuat user");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setCreating(false);
    }
  };

  const handleSigUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) setSigBase64(ev.target.result.toString());
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const saveSignature = async () => {
    if (!sigBase64 || !selectedUserForSig) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UPLOAD_SIGNATURE", payload: { userId: selectedUserForSig.id, base64: sigBase64 } })
      });
      const data = await res.json();
      if (data.success) {
        setShowSigModal(false);
        setSigBase64(null);
        // refresh
        alert("Tanda tangan berhasil disimpan!");
      } else {
        alert(data.error);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setCreating(false);
    }
  };

  
  // Modal state
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
      role: '',
      supervisor_id: '',
      subscription_status: '',
      subscription_end_date: ''
    });
  const [saving, setSaving] = useState(false);

  // Reset Password Modal state
  const [resetPwdUser, setResetPwdUser] = useState<any | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(true);
  const [resettingPwd, setResettingPwd] = useState(false);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);

  const openResetPwdModal = (user: any) => {
    setResetPwdUser(user);
    setNewPassword("");
    setShowNewPassword(true);
    setCopiedCreds(false);
    setResetSuccessMsg(null);
  };

  const generateRandomPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    let generated = "";
    for (let i = 0; i < 8; i++) {
      generated += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(generated);
    setCopiedCreds(false);
    setResetSuccessMsg(null);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPwdUser) return;
    const trimmed = newPassword.trim();
    if (trimmed.length < 6) {
      alert("Password baru minimal 6 karakter.");
      return;
    }
    setResettingPwd(true);
    setResetSuccessMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESET_PASSWORD",
          payload: { userId: resetPwdUser.id, newPassword: trimmed }
        })
      });
      const data = await res.json();
      if (data.success) {
        setResetSuccessMsg(`Password untuk ${resetPwdUser.full_name} berhasil diperbarui!`);
      } else {
        alert(data.error || "Gagal mengganti password.");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setResettingPwd(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!resetPwdUser || !newPassword.trim()) return;
    const displayId = formatDisplayUsername(resetPwdUser.email) || '-';
    const text = `Username: ${displayId}\nPassword Baru: ${newPassword.trim()}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2000);
    } catch {
      alert("Gagal menyalin otomatis. Silakan salin manual.");
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const result = await res.json();
      if (res.ok && Array.isArray(result.users)) {
        setUsers(result.users);
      } else {
        const { data } = await supabase
          .from('users')
          .select('*')
          .order('created_at', { ascending: false });
        if (data) setUsers(data);
      }
    } catch (err) {
      console.error("Failed to fetch users:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (user: any) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus akun ${user.full_name} secara permanen? Seluruh data terkait akun ini akan dihapus.`)) return;
    
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DELETE_USER", payload: { userId: user.id } })
      });
      const data = await res.json();
      if (data.success) {
        // Optimistic UI update: immediately remove user from list
        setUsers(prev => prev.filter(u => u.id !== user.id));
        alert("Akun berhasil dihapus secara permanen!");
        fetchUsers();
      } else {
        alert("Gagal menghapus akun: " + (data.error || "Terjadi kesalahan"));
      }
    } catch (e: any) {
      alert("Error: " + e.message);
    }
    setLoading(false);
  };

  const handleEditClick = (user: any) => {
    setEditingUser(user);
    setEditForm({
        role: user.role,
        supervisor_id: user.supervisor_id || '',
        subscription_status: user.subscription_status || 'Active',
        subscription_end_date: toWibDateInputValue(user.subscription_end_date)
      });
  };

  const handleSave = async () => {
    if (!editingUser) return;
    setSaving(true);
    
    const payload: any = {
      role: editForm.role,
      supervisor_id: editForm.supervisor_id === '' ? null : editForm.supervisor_id,
      subscription_status: editForm.subscription_status
    };

    if (editForm.subscription_status === 'Active') {
        if (editForm.subscription_end_date) {
          payload.subscription_end_date = endOfDayWibFromDateStr(editForm.subscription_end_date);
        } else {
          payload.subscription_end_date = addDaysWibIso(30);
        }
      }

    const { error } = await supabase
      .from('users')
      .update(payload)
      .eq('id', editingUser.id);

    if (error) {
      alert("Gagal memperbarui pengguna: " + error.message);
    } else {
      alert("Pengguna berhasil diperbarui!");
      setEditingUser(null);
      fetchUsers();
    }
    
    setSaving(false);
  };

  const filteredUsers = users.filter(u => 
    (u.full_name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
    (u.role || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.email || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  // List of possible supervisors (Leaders)
  const leaders = users.filter(u => u.role === 'Leader');

  const formatLicenseCountdown = (user: any): string | null => {
    if (user.subscription_status !== 'Active' || !user.subscription_end_date || user.role === 'Developer' || user.role === 'Admin') {
      return null;
    }
    const end = new Date(user.subscription_end_date);
    const diff = end.getTime() - new Date().getTime();
    if (diff <= 0) return '(Berakhir)';
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (days > 0) return `(${days}hr ${hours}j)`;
    return `(${hours} jam lagi)`;
  };

  return (
    <div className="animate-fade-in" style={{ padding: 'clamp(12px, 3vw, 28px)', flex: 1 }}>
      <header style={{ marginBottom: 'clamp(14px, 3vw, 24px)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
        <div style={{ minWidth: 0 }}>
          <h1 className="h2" style={{ color: '#FAFAFA', margin: 0, fontSize: 'clamp(1.25rem, 4vw, 1.75rem)' }}>User Management</h1>
          <p style={{ color: '#A1A1AA', margin: '4px 0 0 0', fontSize: '0.86rem' }}>Atur peran, keanggotaan tim, dan status akun seluruh platform.</p>
        </div>
        
        <div className="stack-mobile" style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', width: 'auto', flex: '1 1 auto', justifyContent: 'flex-end' }}>
            <div className="mobile-full-width" style={{ position: 'relative', flex: '1 1 200px', minWidth: 0 }}>
              <Search size={16} color="#71717A" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="Cari nama atau email..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ 
                  width: '100%', padding: '9px 12px 9px 36px', borderRadius: '8px', border: '1px solid #27272A', backgroundColor: '#111114', color: '#FAFAFA', outline: 'none', fontSize: '0.875rem'
                }}
              />
            </div>
            <div className="mobile-grid-2 mobile-full-width" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button 
                onClick={() => { setCreateMode('TL_SALES'); setShowCreateModal(true); }}
                style={{ padding: '9px 12px', borderRadius: '8px', backgroundColor: '#FAFAFA', color: '#09090B', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontWeight: 600, fontSize: '0.82rem', whiteSpace: 'nowrap' }}
              >
                <Shield size={15} /> + Akun Sales TL
              </button>
              <button 
                onClick={() => { setCreateMode('STANDARD'); setShowCreateModal(true); }}
                style={{ padding: '9px 12px', borderRadius: '8px', backgroundColor: '#18181B', color: '#FAFAFA', border: '1px solid #27272A', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontWeight: 600, fontSize: '0.82rem', whiteSpace: 'nowrap' }}
              >
                <Plus size={15} /> Tambah Biasa
              </button>
            </div>
          </div>
      </header>

      <div style={{ backgroundColor: '#111114', borderRadius: '10px', border: '1px solid #27272A', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#A1A1AA' }}>Memuat data pengguna...</div>
        ) : (
          <>
          {/* Desktop Table */}
          <div className="hidden-mobile table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', color: '#FAFAFA' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #27272A', backgroundColor: '#0C0C0E' }}>
                <th style={{ padding: '14px 16px', color: '#71717A', fontWeight: 600, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Nama Lengkap</th>
                <th style={{ padding: '14px 16px', color: '#71717A', fontWeight: 600, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Role</th>
                <th style={{ padding: '14px 16px', color: '#71717A', fontWeight: 600, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Tim (Supervisor)</th>
                <th style={{ padding: '14px 16px', color: '#71717A', fontWeight: 600, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Status</th>
                <th style={{ padding: '14px 16px', color: '#71717A', fontWeight: 600, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em', textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: '#71717A' }}>
                    Tidak ada pengguna yang ditemukan.
                  </td>
                </tr>
              ) : filteredUsers.map(user => {
                const supervisor = users.find(u => u.id === user.supervisor_id);
                const countdown = formatLicenseCountdown(user);
                return (
                  <tr key={user.id} style={{ borderBottom: '1px solid #18181B' }}>
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: 500, color: '#FAFAFA' }}>{user.full_name}</div>
                      <div style={{ fontSize: '0.8rem', color: '#71717A', marginTop: '2px' }}>{formatDisplayUsername(user.email) || '(Username tidak tersimpan di database)'}</div>
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <span style={{ 
                        padding: '3px 8px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600,
                        backgroundColor: '#18181B',
                        border: '1px solid #27272A',
                        color: user.role === 'Developer' ? '#E4E4E7' : user.role === 'Manager' ? '#FCA5A5' : user.role === 'Leader' ? '#FCD34D' : '#93C5FD'
                      }}>
                        {user.role}
                      </span>
                    </td>
                    <td style={{ padding: '14px 16px', color: '#D4D4D8', fontSize: '0.875rem' }}>
                      {supervisor ? supervisor.full_name : <span style={{ color: '#52525B' }}>-</span>}
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <span style={{ 
                        display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem',
                        color: user.subscription_status === 'Active' ? '#34D399' : '#F87171' 
                      }}>
                        <div style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: user.subscription_status === 'Active' ? '#34D399' : '#F87171' }}></div>
                        {user.subscription_status || 'Active'}
                        {countdown && (
                          <span style={{ fontSize: '0.75rem', color: '#71717A', marginLeft: '4px' }}>
                            {countdown}
                          </span>
                        )}
                      </span>
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                        <button 
                          onClick={() => handleEditClick(user)}
                          style={{ 
                            border: '1px solid #27272A', cursor: 'pointer', color: '#E4E4E7',
                            display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px',
                            borderRadius: '6px', backgroundColor: '#18181B', fontSize: '0.8rem', fontWeight: 500
                          }}
                        >
                          <Edit size={14} /> Edit
                        </button>
                        <button 
                          onClick={() => openResetPwdModal(user)}
                          style={{ 
                            border: '1px solid #27272A', cursor: 'pointer', color: '#FCD34D',
                            display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px',
                            borderRadius: '6px', backgroundColor: '#18181B', fontSize: '0.8rem', fontWeight: 500
                          }}
                        >
                          <KeyRound size={14} /> Password
                        </button>
                        <button 
                          onClick={() => { setSelectedUserForSig(user); setShowSigModal(true); }}
                          style={{ border: '1px solid #27272A', cursor: 'pointer', color: '#34D399', display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px', borderRadius: '6px', backgroundColor: '#18181B', fontSize: '0.8rem', fontWeight: 500 }}
                        >
                          <Upload size={14} /> Upload TTD
                        </button>
                        <button 
                          onClick={() => handleDelete(user)}
                          style={{ 
                            border: '1px solid rgba(239, 68, 68, 0.25)', cursor: 'pointer', color: '#F87171',
                            display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px',
                            borderRadius: '6px', backgroundColor: 'rgba(239, 68, 68, 0.08)', fontSize: '0.8rem', fontWeight: 500
                          }}
                        >
                          <Trash2 size={14} /> Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>

          {/* Mobile Card List (Zero Horizontal Scroll) */}
          <div className="hidden-desktop">
            {filteredUsers.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#71717A', fontSize: '0.88rem' }}>
                Tidak ada pengguna yang ditemukan.
              </div>
            ) : filteredUsers.map((user, idx) => {
              const supervisor = users.find(u => u.id === user.supervisor_id);
              const countdown = formatLicenseCountdown(user);
              return (
                <div
                  key={user.id}
                  style={{
                    padding: '14px',
                    borderBottom: idx === filteredUsers.length - 1 ? 'none' : '1px solid #27272A',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 600, color: '#FAFAFA', fontSize: '0.92rem', wordBreak: 'break-word' }}>
                        {user.full_name}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#71717A', marginTop: '2px', wordBreak: 'break-all' }}>
                        {formatDisplayUsername(user.email) || '(Username tidak tersimpan)'}
                      </div>
                    </div>
                    <span style={{ 
                      padding: '3px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, flexShrink: 0,
                      backgroundColor: '#18181B',
                      border: '1px solid #27272A',
                      color: user.role === 'Developer' ? '#E4E4E7' : user.role === 'Manager' ? '#FCA5A5' : user.role === 'Leader' ? '#FCD34D' : '#93C5FD'
                    }}>
                      {user.role}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '0.78rem' }}>
                    <span style={{ 
                      display: 'inline-flex', alignItems: 'center', gap: '6px',
                      color: user.subscription_status === 'Active' ? '#34D399' : '#F87171' 
                    }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: user.subscription_status === 'Active' ? '#34D399' : '#F87171', display: 'inline-block' }} />
                      <span>{user.subscription_status || 'Active'}</span>
                      {countdown && <span style={{ color: '#71717A' }}>{countdown}</span>}
                    </span>

                    {supervisor && (
                      <span style={{ color: '#A1A1AA' }}>
                        TL: <strong style={{ color: '#E4E4E7' }}>{supervisor.full_name}</strong>
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
                    <button 
                      onClick={() => handleEditClick(user)}
                      style={{ 
                        border: '1px solid #27272A', cursor: 'pointer', color: '#E4E4E7',
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '8px 6px',
                        borderRadius: '7px', backgroundColor: '#18181B', fontSize: '0.76rem', fontWeight: 600
                      }}
                    >
                      <Edit size={13} /> Edit
                    </button>
                    <button 
                      onClick={() => openResetPwdModal(user)}
                      style={{ 
                        border: '1px solid #27272A', cursor: 'pointer', color: '#FCD34D',
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '8px 6px',
                        borderRadius: '7px', backgroundColor: '#18181B', fontSize: '0.76rem', fontWeight: 600
                      }}
                    >
                      <KeyRound size={13} /> Password
                    </button>
                    <button 
                      onClick={() => { setSelectedUserForSig(user); setShowSigModal(true); }}
                      style={{ 
                        border: '1px solid #27272A', cursor: 'pointer', color: '#34D399',
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '8px 6px',
                        borderRadius: '7px', backgroundColor: '#18181B', fontSize: '0.76rem', fontWeight: 600
                      }}
                    >
                      <Upload size={13} /> Upload TTD
                    </button>
                    <button 
                      onClick={() => handleDelete(user)}
                      style={{ 
                        border: '1px solid rgba(239, 68, 68, 0.25)', cursor: 'pointer', color: '#F87171',
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '8px 6px',
                        borderRadius: '7px', backgroundColor: 'rgba(239, 68, 68, 0.08)', fontSize: '0.76rem', fontWeight: 600
                      }}
                    >
                      <Trash2 size={13} /> Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          </>
        )}
      </div>

      {/* Edit Modal */}
      {editingUser && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
          backgroundColor: 'rgba(0, 0, 0, 0.78)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px'
        }}>
          <div className="animate-fade-in" style={{ 
            backgroundColor: '#111114', width: '100%', maxWidth: '450px', maxHeight: '90vh',
            borderRadius: '12px', border: '1px solid #27272A', overflow: 'hidden', display: 'flex', flexDirection: 'column'
          }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #27272A', backgroundColor: '#0C0C0E', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
              <h3 style={{ margin: 0, color: '#FAFAFA', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.05rem' }}>
                <UserCog size={18} color="#A1A1AA" /> Edit Pengguna
              </h3>
              <button onClick={() => setEditingUser(null)} style={{ background: 'none', border: 'none', color: '#71717A', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto', flex: 1 }}>
              <div>
                <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Nama Pengguna</p>
                <div style={{ padding: '10px 14px', backgroundColor: '#09090B', borderRadius: '6px', color: '#FAFAFA', border: '1px solid #27272A' }}>
                  {editingUser.full_name}
                </div>
              </div>

              <div>
                <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Role (Jabatan)</p>
                <select 
                  value={editForm.role}
                  onChange={(e) => setEditForm({...editForm, role: e.target.value})}
                  style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }}
                >
                  <option value="Sales">Sales</option>
                  <option value="Leader">Leader</option>
                  <option value="Manager">Manager</option>
                  <option value="Developer">Developer</option>
                </select>

                
                {editForm.subscription_status === 'Active' && (
                  <div style={{ marginTop: '16px' }}>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Tanggal Berakhir Lisensi (23:59 WIB)</p>
                    <input 
                      type="date" 
                      value={editForm.subscription_end_date}
                      onChange={(e) => setEditForm({...editForm, subscription_end_date: e.target.value})}
                      style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none', colorScheme: 'dark' }}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                      {[
                        { label: '+7 Hari', days: 7 },
                        { label: '+30 Hari', days: 30 },
                        { label: '+90 Hari', days: 90 },
                        { label: '+1 Tahun', days: 365 },
                      ].map((opt) => (
                        <button
                          key={opt.days}
                          type="button"
                          onClick={() =>
                            setEditForm({
                              ...editForm,
                              subscription_end_date: addDaysWibDateStr(opt.days, editForm.subscription_end_date),
                            })
                          }
                          style={{
                            padding: '4px 9px',
                            borderRadius: '6px',
                            border: '1px solid #27272A',
                            backgroundColor: '#18181B',
                            color: '#E4E4E7',
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}


              </div>

              {editForm.role === 'Sales' && (
                <div>
                  <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Tim (Supervisor)</p>
                  <select 
                    value={editForm.supervisor_id}
                    onChange={(e) => setEditForm({...editForm, supervisor_id: e.target.value})}
                    style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }}
                  >
                    <option value="">Tanpa Tim (Kosong)</option>
                    {leaders.map(l => (
                      <option key={l.id} value={l.id}>{l.full_name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Status Akun</p>
                <select 
                  value={editForm.subscription_status}
                  onChange={(e) => setEditForm({...editForm, subscription_status: e.target.value})}
                  style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }}
                >
                  <option value="Active">Active</option>
                  <option value="Pending Approval">Pending Approval (Menunggu Aktivasi)</option>
                  <option value="Pending Payment">Pending Payment</option>
                  <option value="Suspended">Suspended (Ditangguhkan)</option>
                </select>
              </div>
            </div>

            <div style={{ padding: '14px 18px', borderTop: '1px solid #27272A', display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '10px', backgroundColor: '#0C0C0E' }}>
              <button 
                onClick={() => setEditingUser(null)}
                style={{ padding: '8px 14px', borderRadius: '6px', border: '1px solid #27272A', backgroundColor: '#18181B', color: '#E4E4E7', cursor: 'pointer', fontSize: '0.85rem' }}
              >
                Batal
              </button>
              <button 
                onClick={handleSave}
                disabled={saving}
                style={{ padding: '8px 16px', borderRadius: '6px', border: 'none', backgroundColor: '#FAFAFA', color: '#09090B', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', opacity: saving ? 0.7 : 1, fontSize: '0.85rem' }}
              >
                <Save size={15} /> {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </div>
      )}
    
      {/* Create Modal */}
      {showCreateModal && typeof document !== 'undefined' ? createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.78)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div className="animate-fade-in" style={{ backgroundColor: '#111114', width: '100%', maxWidth: '480px', borderRadius: '12px', border: '1px solid #27272A', overflow: 'hidden', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            
            {/* Header */}
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #27272A', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0C0C0E' }}>
              <h3 style={{ margin: 0, color: '#FAFAFA', fontSize: '1.05rem' }}>Buat Akun Baru</h3>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', color: '#71717A', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            {/* Mode Switch Tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid #27272A', backgroundColor: '#09090B' }}>
              <button
                type="button"
                onClick={() => setCreateMode('TL_SALES')}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  background: createMode === 'TL_SALES' ? '#141417' : 'transparent',
                  border: 'none',
                  borderBottom: createMode === 'TL_SALES' ? '2px solid #FAFAFA' : 'none',
                  color: createMode === 'TL_SALES' ? '#FAFAFA' : '#71717A',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <Shield size={16} /> Akun Sales TL
              </button>
              <button
                type="button"
                onClick={() => setCreateMode('STANDARD')}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  background: createMode === 'STANDARD' ? '#141417' : 'transparent',
                  border: 'none',
                  borderBottom: createMode === 'STANDARD' ? '2px solid #FAFAFA' : 'none',
                  color: createMode === 'STANDARD' ? '#FAFAFA' : '#71717A',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <Users size={16} /> Akun Standar
              </button>
            </div>

            {/* Content Scrollable */}
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {createMode === 'TL_SALES' ? (
                <form onSubmit={handleCreateTlSalesUser} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ padding: '10px 12px', backgroundColor: '#18181B', border: '1px solid #27272A', borderRadius: '8px', fontSize: '0.785rem', color: '#D4D4D8', lineHeight: 1.45 }}>
                    <strong style={{ color: '#FAFAFA' }}>Format Akun Sales TL:</strong> Nama &amp; tanda tangan Team Leader yang diisi akan otomatis terkunci pada kolom kanan bawah PDF formulir.
                  </div>

                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA', fontWeight: 500 }}>
                      Nama Lengkap Team Leader (TL) <span style={{ color: '#EF4444' }}>*</span>
                    </p>
                    <input 
                      required 
                      type="text" 
                      placeholder="Contoh: Muhammad Ayi N. H. atau Dimas Prasetyo" 
                      value={tlSalesForm.tlFullName} 
                      onChange={e => {
                        const val = e.target.value;
                        const firstWord = val.trim().split(' ')[0] || '';
                        setTlSalesForm(prev => ({
                          ...prev,
                          tlFullName: val,
                          salesFullName: prev.salesFullName || (firstWord ? `Sales ${firstWord}` : ''),
                          salesEmail: prev.salesEmail || (firstWord ? `${firstWord.toLowerCase()}_sales@zentry.com` : '')
                        }));
                      }} 
                      style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }} 
                    />
                    <span style={{ fontSize: '0.72rem', color: '#71717A' }}>Nama ini yang akan tercetak di kotak tanda tangan TL (kanan bawah PDF).</span>
                  </div>

                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA', fontWeight: 500 }}>
                      Tanda Tangan Digital TL <span style={{ color: '#EF4444' }}>*</span>
                    </p>
                    <input type="file" accept="image/*" ref={tlSigFileInputRef} onChange={handleTlSigUpload} style={{ display: 'none' }} />
                    <div 
                      onClick={() => tlSigFileInputRef.current?.click()} 
                      style={{ 
                        border: '1px dashed #3F3F46', 
                        borderRadius: '8px', 
                        padding: '16px', 
                        textAlign: 'center', 
                        cursor: 'pointer', 
                        backgroundColor: '#09090B',
                        transition: 'all 0.2s'
                      }}
                    >
                      {tlSigBase64 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                          <img src={tlSigBase64} alt="Preview TTD TL" style={{ maxHeight: '80px', objectFit: 'contain' }} />
                          <span style={{ fontSize: '0.75rem', color: '#34D399', fontWeight: 600 }}>Tanda Tangan Terpilih (Klik untuk ganti)</span>
                        </div>
                      ) : (
                        <div style={{ color: '#A1A1AA', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                          <Upload size={20} color="#71717A" />
                          <span style={{ fontSize: '0.82rem', fontWeight: 500 }}>Klik untuk pilih file tanda tangan (.png transparan)</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA', fontWeight: 500 }}>
                      Username / Email Login Sales <span style={{ color: '#EF4444' }}>*</span>
                    </p>
                    <input 
                      required 
                      type="text" 
                      placeholder="Contoh: xxxmonlightxxx atau dimas_sales@zentry.com" 
                      value={tlSalesForm.salesEmail} 
                      onChange={e => setTlSalesForm({...tlSalesForm, salesEmail: e.target.value})} 
                      style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }} 
                    />
                    <span style={{ fontSize: '0.72rem', color: '#71717A' }}>Boleh tanpa &apos;@&apos; (otomatis tersimpan sebagai username@zentry.com).</span>
                  </div>

                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA', fontWeight: 500 }}>
                      Password Login <span style={{ color: '#EF4444' }}>*</span>
                    </p>
                    <input 
                      required 
                      type="text" 
                      minLength={6} 
                      placeholder="Contoh: password123" 
                      value={tlSalesForm.salesPassword} 
                      onChange={e => setTlSalesForm({...tlSalesForm, salesPassword: e.target.value})} 
                      style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }} 
                    />
                  </div>

                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA', fontWeight: 500 }}>
                      Nama Akun / Sales Display (Opsional)
                    </p>
                    <input 
                      type="text" 
                      placeholder="Contoh: Sales Dimas" 
                      value={tlSalesForm.salesFullName} 
                      onChange={e => setTlSalesForm({...tlSalesForm, salesFullName: e.target.value})} 
                      style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }} 
                    />
                  </div>

                  <button 
                    type="submit" 
                    disabled={creating} 
                    style={{ 
                      padding: '11px 16px', 
                      borderRadius: '8px', 
                      border: 'none', 
                      backgroundColor: '#FAFAFA', 
                      color: '#09090B', 
                      cursor: creating ? 'not-allowed' : 'pointer', 
                      fontWeight: 600, 
                      marginTop: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    <Shield size={16} /> {creating ? 'Memproses Akun...' : 'Simpan & Aktifkan Akun Sales TL'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCreateUser} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Nama Lengkap</p>
                    <input required type="text" value={createForm.fullName} onChange={e => setCreateForm({...createForm, fullName: e.target.value})} style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }} />
                  </div>
                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Username / Email</p>
                    <input required type="text" placeholder="Contoh: xxxmonlightxxx atau nama@zentry.com" value={createForm.email} onChange={e => setCreateForm({...createForm, email: e.target.value})} style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }} />
                    <span style={{ fontSize: '0.72rem', color: '#71717A' }}>Boleh tanpa &apos;@&apos; (otomatis tersimpan sebagai username@zentry.com).</span>
                  </div>
                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Password</p>
                    <input required type="text" minLength={6} value={createForm.password} onChange={e => setCreateForm({...createForm, password: e.target.value})} style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }} />
                  </div>
                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Role / Jabatan</p>
                    <select value={createForm.role} onChange={e => setCreateForm({...createForm, role: e.target.value})} style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }}>
                      <option value="Sales">Sales</option>
                      <option value="Leader">Leader</option>
                      <option value="Manager">Manager</option>
                      <option value="Developer">Developer</option>
                    </select>
                  </div>
                  {createForm.role === 'Sales' && (
                    <div>
                      <p style={{ margin: '0 0 4px 0', fontSize: '0.82rem', color: '#A1A1AA' }}>Pilih Atasan (Leader)</p>
                      <select value={createForm.supervisorId} onChange={e => setCreateForm({...createForm, supervisorId: e.target.value})} style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }}>
                        <option value="">-- Pilih Leader --</option>
                        {leaders.map(l => <option key={l.id} value={l.id}>{l.full_name}</option>)}
                      </select>
                    </div>
                  )}
                  <button type="submit" disabled={creating} style={{ padding: '10px 16px', borderRadius: '8px', border: 'none', backgroundColor: '#FAFAFA', color: '#09090B', cursor: 'pointer', fontWeight: 600, marginTop: '8px' }}>
                    {creating ? 'Menyimpan...' : 'Buat Akun Standar'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>, document.body) : null}

      {/* Signature Modal */}
      {showSigModal && typeof document !== 'undefined' ? createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.78)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div className="animate-fade-in" style={{ backgroundColor: '#111114', width: '100%', maxWidth: '400px', maxHeight: '90vh', overflowY: 'auto', borderRadius: '12px', border: '1px solid #27272A', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '8px' }}>
              <h3 style={{ margin: 0, color: '#FAFAFA', fontSize: '1rem', wordBreak: 'break-word' }}>Tanda Tangan: {selectedUserForSig?.full_name}</h3>
              <button onClick={() => { setShowSigModal(false); setSigBase64(null); }} style={{ background: 'none', border: 'none', color: '#71717A', cursor: 'pointer', flexShrink: 0 }}><X size={20} /></button>
            </div>
            <p style={{ margin: '0 0 16px 0', fontSize: '0.85rem', color: '#A1A1AA' }}>Upload gambar tanda tangan berlatar transparan (.png/.jpeg).</p>
            <input type="file" accept="image/*" ref={fileInputRef} onChange={handleSigUpload} style={{ display: 'none' }} />
            <div onClick={() => fileInputRef.current?.click()} style={{ border: '1px dashed #3F3F46', borderRadius: '8px', padding: '24px', textAlign: 'center', cursor: 'pointer', marginBottom: '16px', backgroundColor: '#09090B' }}>
              {sigBase64 ? <img src={sigBase64} alt="Preview" style={{ maxHeight: '100px', margin: '0 auto' }} /> : <div style={{ color: '#71717A' }}>Klik untuk memilih gambar</div>}
            </div>
            <button onClick={saveSignature} disabled={!sigBase64 || creating} style={{ width: '100%', padding: '10px 16px', borderRadius: '8px', border: 'none', backgroundColor: '#FAFAFA', color: '#09090B', cursor: 'pointer', fontWeight: 600 }}>
              {creating ? 'Menyimpan...' : 'Simpan Tanda Tangan'}
            </button>
          </div>
        </div>, document.body) : null}

      {/* Reset Password Modal */}
      {resetPwdUser && typeof document !== 'undefined' ? createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.78)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div className="animate-fade-in" style={{ backgroundColor: '#111114', width: '100%', maxWidth: '430px', maxHeight: '90vh', borderRadius: '12px', border: '1px solid #27272A', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #27272A', backgroundColor: '#0C0C0E', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, color: '#FAFAFA', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.02rem' }}>
                <KeyRound size={17} color="#FCD34D" /> Ganti Password Akun
              </h3>
              <button type="button" onClick={() => setResetPwdUser(null)} style={{ background: 'none', border: 'none', color: '#71717A', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleResetPassword} style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px', overflowY: 'auto' }}>
              <div style={{ padding: '10px 12px', backgroundColor: '#09090B', borderRadius: '8px', border: '1px solid #27272A' }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#FAFAFA' }}>{resetPwdUser.full_name}</div>
                <div style={{ fontSize: '0.78rem', color: '#A1A1AA', marginTop: '2px', wordBreak: 'break-all' }}>
                  {formatDisplayUsername(resetPwdUser.email) || '(Username tidak tersimpan)'}
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.82rem', color: '#A1A1AA', fontWeight: 500 }}>
                    Password Baru <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <button
                    type="button"
                    onClick={generateRandomPassword}
                    style={{ background: '#18181B', border: '1px solid #27272A', color: '#E4E4E7', borderRadius: '6px', padding: '4px 9px', fontSize: '0.74rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <RefreshCw size={12} /> Generate Acak
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    required
                    minLength={6}
                    type={showNewPassword ? "text" : "password"}
                    placeholder="Minimal 6 karakter..."
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); setResetSuccessMsg(null); setCopiedCreds(false); }}
                    style={{ width: '100%', padding: '10px 38px 10px 12px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none', fontSize: '0.9rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#71717A', cursor: 'pointer', padding: 0, display: 'flex' }}
                    title={showNewPassword ? "Sembunyikan" : "Tampilkan"}
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {resetSuccessMsg && (
                <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#34D399', fontSize: '0.82rem', fontWeight: 500 }}>
                  {resetSuccessMsg}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                <button
                  type="submit"
                  disabled={resettingPwd || newPassword.trim().length < 6}
                  style={{ width: '100%', padding: '10px 16px', borderRadius: '8px', border: 'none', backgroundColor: '#FAFAFA', color: '#09090B', fontWeight: 600, cursor: resettingPwd || newPassword.trim().length < 6 ? 'not-allowed' : 'pointer', opacity: resettingPwd || newPassword.trim().length < 6 ? 0.6 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', fontSize: '0.88rem' }}
                >
                  <Save size={15} /> {resettingPwd ? 'Menyimpan...' : 'Simpan Password Baru'}
                </button>

                {newPassword.trim().length >= 6 && (
                  <button
                    type="button"
                    onClick={handleCopyCredentials}
                    style={{ width: '100%', padding: '9px 14px', borderRadius: '8px', border: '1px solid #27272A', backgroundColor: '#18181B', color: copiedCreds ? '#34D399' : '#E4E4E7', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '0.82rem' }}
                  >
                    {copiedCreds ? <Check size={14} /> : <Copy size={14} />}
                    {copiedCreds ? 'Info Login Tersalin!' : 'Salin Username & Password Baru'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>, document.body) : null}

    </div>
  );
}
