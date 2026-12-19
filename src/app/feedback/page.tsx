"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Send, MessageSquare, Clock, CheckCircle2, Shield,
  Hash, ChevronRight, Check, AlertCircle,
  RefreshCw, HelpCircle
} from "lucide-react";

export default function SubmitFeedbackPage() {
  const supabase = createClient();

  const [type, setType] = useState('Saran');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const [user, setUser] = useState<any>(null);
  const [myFeedbacks, setMyFeedbacks] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetchUserAndHistory();
  }, []);

  const fetchUserAndHistory = async () => {
    setLoadingHistory(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setUser(user);
      const { data } = await supabase
        .from('feedbacks')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (data) setMyFeedbacks(data);
    }
    setLoadingHistory(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || isSubmitting) return;

    setIsSubmitting(true);

    if (!user) {
      alert("Anda harus login untuk mengirim masukan.");
      setIsSubmitting(false);
      return;
    }

    const { error } = await supabase
      .from('feedbacks')
      .insert({
        user_id: user.id,
        type: type,
        message: message,
        status: 'New'
      });

    setIsSubmitting(false);

    if (error) {
      alert("Gagal mengirim pesan: " + error.message);
    } else {
      setSuccess(true);
      setMessage('');
      fetchUserAndHistory();
      setTimeout(() => setSuccess(false), 5000);
    }
  };

  const filteredFeedbacks = useMemo(() => {
    return myFeedbacks.filter((item) => {
      if (statusFilter === 'Semua Status') return true;
      if (statusFilter === 'Menunggu Review') return item.status === 'New';
      if (statusFilter === 'Ditindaklanjuti') return item.status === 'In Progress';
      if (statusFilter === 'Selesai') return item.status === 'Resolved';
      return true;
    });
  }, [myFeedbacks, statusFilter]);

  const getTicketNumber = (item: any, index: number) => {
    const datePart = new Date(item.created_at).toISOString().slice(2, 10).replace(/-/g, '');
    const idPart = String(item.id || index + 1).slice(-3).padStart(3, '0');
    return `#FB-${datePart}-${idPart}`;
  };

  return (
    <div
      className="animate-fade-in"
      style={{
        padding: 'clamp(14px, 3vw, 28px)',
        backgroundColor: '#F8FAFC',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
        maxWidth: '960px',
        width: '100%',
        margin: '0 auto',
      }}
    >
      {/* Clean Header */}
      <header style={{ paddingBottom: '14px', borderBottom: '1px solid #E2E8F0' }}>
        <h1 style={{ fontSize: 'clamp(1.25rem, 4vw, 1.6rem)', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.4px' }}>
          Kritik &amp; Saran
        </h1>
        <p style={{ fontSize: '0.86rem', color: '#64748B', margin: '4px 0 0 0', fontWeight: 500 }}>
          Kirimkan usulan fitur atau laporan kendala teknis agar sistem dapat segera diperbaiki.
        </p>
      </header>

      {/* Success Notification Alert */}
      {success && (
        <div
          className="animate-fade-in"
          style={{
            backgroundColor: '#ECFDF5',
            border: '1px solid #A7F3D0',
            color: '#065F46',
            padding: '12px 16px',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div style={{ width: '28px', height: '28px', borderRadius: '7px', backgroundColor: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', flexShrink: 0 }}>
            <Check size={16} strokeWidth={3} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#047857' }}>Laporan Berhasil Dikirim</div>
            <div style={{ fontSize: '0.8rem', color: '#065F46', marginTop: '2px' }}>Masukan Anda sudah tercatat dan akan ditinjau tim pengembang.</div>
          </div>
        </div>
      )}

      {/* Main Card: Form Kritik & Saran */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '10px',
          border: '1px solid #E2E8F0',
          padding: 'clamp(14px, 3vw, 24px)',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* 1. Pilih Kategori */}
          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Kategori Laporan
            </label>
            <div className="grid-mobile-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[
                {
                  id: 'Saran',
                  title: 'Saran & Usulan Fitur',
                  desc: 'Ide perbaikan alur kerja atau fitur baru',
                },
                {
                  id: 'Kritik',
                  title: 'Kendala / Bug Sistem',
                  desc: 'Laporan error, tampilan rusak, atau data tidak sesuai',
                },
              ].map((opt) => {
                const active = type === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setType(opt.id)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: `1.5px solid ${active ? '#0F172A' : '#E2E8F0'}`,
                      backgroundColor: active ? '#F8FAFC' : '#FFFFFF',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <div
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        border: `2px solid ${active ? '#0F172A' : '#CBD5E1'}`,
                        backgroundColor: active ? '#0F172A' : '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {active && <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#FFFFFF' }} />}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0F172A' }}>{opt.title}</div>
                      <div style={{ fontSize: '0.76rem', color: '#64748B', marginTop: '2px' }}>{opt.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Text Area */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Detail Pesan
              </label>
              <span style={{ fontSize: '0.76rem', fontWeight: 600, color: message.length > 900 ? '#D97706' : '#64748B' }}>
                {message.length} / 1000
              </span>
            </div>
            <textarea
              rows={5}
              maxLength={1000}
              placeholder={
                type === 'Saran'
                  ? "Tuliskan saran atau fitur yang Anda butuhkan di ZentryX..."
                  : "Jelaskan kendala atau error yang terjadi (halaman mana & langkah kejadiannya)..."
              }
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              style={{
                width: '100%',
                minHeight: '120px',
                padding: '12px 14px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                fontSize: '0.9rem',
                color: '#0F172A',
                outline: 'none',
                resize: 'vertical',
                lineHeight: 1.5,
                fontFamily: 'inherit',
              }}
              required
            />
          </div>

          {/* 3. Submit Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '0.78rem', color: '#64748B', fontWeight: 500 }}>
              <Shield size={15} color="#475569" style={{ flexShrink: 0 }} />
              <span>Laporan dikirim langsung ke panel Developer ZentryX.</span>
            </div>

            <button
              type="submit"
              className="mobile-full-width"
              disabled={isSubmitting || !message.trim()}
              style={{
                height: '42px',
                padding: '0 22px',
                borderRadius: '8px',
                backgroundColor: isSubmitting || !message.trim() ? '#CBD5E1' : '#0F172A',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '0.86rem',
                border: 'none',
                cursor: isSubmitting || !message.trim() ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <Send size={15} />
              <span>{isSubmitting ? "Mengirim..." : "Kirim Laporan"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Status Laporan Anda */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '10px',
          border: '1px solid #E2E8F0',
          padding: 'clamp(14px, 3vw, 24px)',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', paddingBottom: '12px', borderBottom: '1px solid #E2E8F0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Clock size={18} color="#0F172A" />
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                Riwayat Laporan Anda
              </h3>
              <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '2px 0 0 0' }}>
                Pantau status tindak lanjut masukan yang telah dikirim.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={fetchUserAndHistory}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#475569',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Muat Ulang"
            >
              <RefreshCw size={15} className={loadingHistory ? "animate-spin" : ""} />
            </button>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                height: '36px',
                padding: '0 12px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: '#334155',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="Semua Status">Semua Status</option>
              <option value="Menunggu Review">Menunggu Review</option>
              <option value="Ditindaklanjuti">Ditindaklanjuti</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>
        </div>

        {loadingHistory ? (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: '#64748B', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
            <RefreshCw size={20} className="animate-spin" color="#0F172A" />
            <span>Memuat riwayat masukan...</span>
          </div>
        ) : filteredFeedbacks.length === 0 ? (
          <div style={{ padding: '36px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px dashed #CBD5E1' }}>
            <HelpCircle size={26} color="#94A3B8" />
            <div>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', margin: '0 0 3px 0' }}>Belum Ada Laporan</h4>
              <p style={{ fontSize: '0.82rem', color: '#64748B', margin: 0 }}>
                {statusFilter === 'Semua Status'
                  ? "Anda belum pernah mengirimkan kritik ataupun saran."
                  : `Tidak ada laporan dengan status "${statusFilter}".`}
              </p>
            </div>
            {statusFilter !== 'Semua Status' && (
              <button
                type="button"
                onClick={() => setStatusFilter('Semua Status')}
                style={{ padding: '6px 14px', borderRadius: '7px', backgroundColor: '#FFFFFF', color: '#0F172A', fontWeight: 600, fontSize: '0.8rem', border: '1px solid #CBD5E1', cursor: 'pointer', marginTop: '4px' }}
              >
                Lihat Semua Status
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {filteredFeedbacks.map((item, idx) => {
              const isKritik = item.type === 'Kritik';
              const isExpanded = expandedId === item.id;
              const formattedDate = new Date(item.created_at).toLocaleString('id-ID', {
                day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
              });
              const ticketNo = getTicketNumber(item, idx);

              return (
                <div
                  key={item.id}
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  style={{
                    borderRadius: '8px',
                    border: `1px solid ${isExpanded ? '#0F172A' : '#E2E8F0'}`,
                    backgroundColor: isExpanded ? '#F8FAFC' : '#FFFFFF',
                    padding: '14px 16px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {isKritik ? (
                        <span style={{
                          padding: '3px 8px', borderRadius: '5px',
                          backgroundColor: '#FFF7ED', color: '#C2410C', border: '1px solid #FED7AA',
                          fontSize: '0.72rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px'
                        }}>
                          <AlertCircle size={12} />
                          <span>Kritik</span>
                        </span>
                      ) : (
                        <span style={{
                          padding: '3px 8px', borderRadius: '5px',
                          backgroundColor: '#F1F5F9', color: '#0F172A', border: '1px solid #CBD5E1',
                          fontSize: '0.72rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px'
                        }}>
                          <MessageSquare size={12} />
                          <span>Saran</span>
                        </span>
                      )}

                      <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 500 }}>
                        {formattedDate}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {item.status === 'Resolved' ? (
                        <span style={{
                          padding: '3px 8px', borderRadius: '5px',
                          backgroundColor: '#DCFCE7', color: '#15803D',
                          fontSize: '0.72rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px'
                        }}>
                          <CheckCircle2 size={12} />
                          <span>Selesai</span>
                        </span>
                      ) : item.status === 'In Progress' ? (
                        <span style={{
                          padding: '3px 8px', borderRadius: '5px',
                          backgroundColor: '#E0F2FE', color: '#0369A1',
                          fontSize: '0.72rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px'
                        }}>
                          <Clock size={12} />
                          <span>Ditindaklanjuti</span>
                        </span>
                      ) : (
                        <span style={{
                          padding: '3px 8px', borderRadius: '5px',
                          backgroundColor: '#F1F5F9', color: '#334155',
                          fontSize: '0.72rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px'
                        }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#64748B', display: 'inline-block' }} />
                          <span>Menunggu Review</span>
                        </span>
                      )}

                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.74rem', fontWeight: 600, color: '#64748B', fontFamily: 'monospace' }}>
                        <Hash size={12} color="#94A3B8" />
                        <span>{ticketNo.replace('#', '')}</span>
                      </span>

                      <ChevronRight size={16} color="#64748B" style={{ transform: isExpanded ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }} />
                    </div>
                  </div>

                  <div style={{ fontSize: '0.88rem', color: '#0F172A', fontWeight: 500, lineHeight: 1.5, wordBreak: 'break-word' }}>
                    {item.message}
                  </div>

                  {isExpanded && (
                    <div style={{
                      paddingTop: '10px',
                      borderTop: '1px solid #E2E8F0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                      fontSize: '0.76rem',
                      color: '#475569',
                    }}>
                      <span>ID: <strong style={{ fontFamily: 'monospace' }}>{item.id}</strong></span>
                      <span>
                        Status:{' '}
                        <strong style={{ color: '#0F172A' }}>
                          {item.status === 'New' ? 'Menunggu Review Developer' : item.status === 'In Progress' ? 'Sedang Ditindaklanjuti' : 'Selesai Ditangani'}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {filteredFeedbacks.length > 0 && (
          <div style={{ fontSize: '0.78rem', color: '#64748B', textAlign: 'right' }}>
            Menampilkan {filteredFeedbacks.length} dari {myFeedbacks.length} laporan
          </div>
        )}
      </div>
    </div>
  );
}
