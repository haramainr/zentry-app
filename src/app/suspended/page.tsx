"use client";

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  ShieldAlert,
  Clock,
  Ban,
  RefreshCw,
  LogOut,
  Copy,
  Check,
  Mail,
  Calendar,
  Loader2,
} from 'lucide-react';

function formatEndDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function SuspendedPage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [userEmail, setUserEmail] = useState<string>('');

  const fetchAccountStatus = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
      setRefreshMessage(null);
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }

      setUserEmail(user.email || '');

      const { data: userData } = await supabase
        .from('users')
        .select('full_name, role, subscription_status, subscription_end_date')
        .eq('id', user.id)
        .single();

      if (userData) {
        const endDate = userData.subscription_end_date ? new Date(userData.subscription_end_date) : null;
        const isExpired = Boolean(endDate && endDate < new Date());
        const isActive =
          userData.role === 'Developer' ||
          userData.role === 'Admin' ||
          (userData.subscription_status === 'Active' && !isExpired);

        if (isActive) {
          window.location.href = '/';
          return;
        }
      }

      setProfile(userData);
      if (isManualRefresh) {
        setRefreshMessage('Status akun masih belum aktif. Silakan hubungi Admin ZentryX.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    fetchAccountStatus(false);
  }, [fetchAccountStatus]);

  const handleBackToLogin = async () => {
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore signOut error and continue redirect to login
    }
    document.cookie = 'dummy_auth=; path=/; max-age=0';
    document.cookie = 'dummy_role=; path=/; max-age=0';
    document.cookie = 'dummy_user_id=; path=/; max-age=0';
    document.cookie = 'dummy_name=; path=/; max-age=0';
    document.cookie = 'dummy_email=; path=/; max-age=0';
    window.location.href = '/login';
  };

  const handleCopyEmail = () => {
    if (!userEmail) return;
    navigator.clipboard.writeText(userEmail);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#475569', fontSize: '0.9rem', fontWeight: 600 }}>
          <Loader2 size={18} className="animate-spin" color="#0F172A" />
          <span>Memeriksa status akun...</span>
        </div>
      </div>
    );
  }

  const status = profile?.subscription_status;
  const endDate = profile?.subscription_end_date ? new Date(profile.subscription_end_date) : null;
  const isExpiredOrPayment =
    status === 'Pending Payment' ||
    status === 'Expired' ||
    Boolean(endDate && endDate < new Date());
  const isPendingApproval = status === 'Pending Approval';

  const statusConfig = isExpiredOrPayment
    ? {
        badgeLabel: 'Masa Aktif Habis',
        badgeBg: 'rgba(245, 158, 11, 0.16)',
        badgeColor: '#FBBF24',
        badgeBorder: 'rgba(251, 191, 36, 0.3)',
        Icon: ShieldAlert,
        title: 'Masa Aktif Belum Dimulai / Habis',
        subtitle:
          'Untuk mulai menggunakan atau memperpanjang akses ZentryX, silakan hubungi Admin ZentryX untuk informasi aktivasi.',
        statusChipText: status === 'Pending Payment' ? 'Menunggu Pembayaran' : 'Kadaluarsa',
        statusChipBg: '#FEF3C7',
        statusChipColor: '#B45309',
      }
    : isPendingApproval
      ? {
          badgeLabel: 'Menunggu Aktivasi',
          badgeBg: 'rgba(56, 189, 248, 0.16)',
          badgeColor: '#38BDF8',
          badgeBorder: 'rgba(56, 189, 248, 0.3)',
          Icon: Clock,
          title: 'Akun Menunggu Persetujuan Admin',
          subtitle:
            'Pendaftaran akun Anda berhasil. Hubungi Admin atau Developer ZentryX untuk mengaktifkan akses akun Anda.',
          statusChipText: 'Pending Approval',
          statusChipBg: '#E0F2FE',
          statusChipColor: '#0369A1',
        }
      : {
          badgeLabel: 'Akses Ditangguhkan',
          badgeBg: 'rgba(248, 113, 113, 0.16)',
          badgeColor: '#F87171',
          badgeBorder: 'rgba(248, 113, 113, 0.3)',
          Icon: Ban,
          title: 'Akses Akun Ditangguhkan',
          subtitle:
            'Akun Anda sementara dinonaktifkan oleh Administrator. Silakan hubungi Admin ZentryX untuk konfirmasi.',
          statusChipText: status || 'Suspended',
          statusChipBg: '#FEE2E2',
          statusChipColor: '#B91C1C',
        };

  const StatusIcon = statusConfig.Icon;
  const formattedEndDate = formatEndDate(profile?.subscription_end_date);

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F1F5F9',
        backgroundImage:
          'radial-gradient(circle at 15% 10%, rgba(15, 23, 42, 0.06) 0%, transparent 45%), radial-gradient(circle at 85% 90%, rgba(2, 132, 199, 0.06) 0%, transparent 45%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(14px, 4vw, 28px)',
      }}
    >
      <div
        className="animate-fade-in"
        style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: '#FFFFFF',
          borderRadius: '14px',
          border: '1px solid #E2E8F0',
          boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.14)',
          overflow: 'hidden',
        }}
      >
        {/* Top Dark Enterprise Header */}
        <div
          style={{
            backgroundColor: '#0F172A',
            padding: '18px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            borderBottom: '1px solid #1E293B',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Image
              src="/zentryx-logo.png"
              width={28}
              height={28}
              alt="ZentryX"
              style={{ objectFit: 'contain', filter: 'brightness(0) invert(1)' }}
            />
            <span style={{ color: '#FFFFFF', fontWeight: 800, fontSize: '1rem', letterSpacing: '-0.2px' }}>
              ZentryX
            </span>
          </div>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '0.72rem',
              fontWeight: 700,
              backgroundColor: statusConfig.badgeBg,
              color: statusConfig.badgeColor,
              border: `1px solid ${statusConfig.badgeBorder}`,
            }}
          >
            <StatusIcon size={13} />
            <span>{statusConfig.badgeLabel}</span>
          </span>
        </div>

        {/* Body */}
        <div style={{ padding: 'clamp(18px, 4vw, 24px)' }}>
          <h1 style={{ margin: '0 0 8px 0', fontSize: 'clamp(1.15rem, 3.5vw, 1.32rem)', fontWeight: 800, color: '#0F172A', lineHeight: 1.3 }}>
            {statusConfig.title}
          </h1>
          <p style={{ margin: '0 0 18px 0', fontSize: '0.86rem', color: '#64748B', lineHeight: 1.55 }}>
            {statusConfig.subtitle}
          </p>

          {/* Account Summary Box */}
          <div
            style={{
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '10px',
              padding: '12px 14px',
              marginBottom: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                <Mail size={14} color="#64748B" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0F172A', wordBreak: 'break-all' }}>
                  {userEmail || '-'}
                </span>
              </div>
              {userEmail && (
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    border: `1px solid ${copiedEmail ? '#10B981' : '#CBD5E1'}`,
                    backgroundColor: copiedEmail ? '#ECFDF5' : '#FFFFFF',
                    color: copiedEmail ? '#059669' : '#475569',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {copiedEmail ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedEmail ? 'Tersalin' : 'Salin'}</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px solid #E2E8F0', fontSize: '0.76rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#64748B' }}>
                <span>Status:</span>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: '5px',
                    fontWeight: 700,
                    backgroundColor: statusConfig.statusChipBg,
                    color: statusConfig.statusChipColor,
                  }}
                >
                  {statusConfig.statusChipText}
                </span>
              </div>
              {formattedEndDate && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#64748B' }}>
                  <Calendar size={12} />
                  <span>Berakhir: <strong style={{ color: '#334155' }}>{formattedEndDate}</strong></span>
                </div>
              )}
            </div>
          </div>

          {/* 3-Step Guide */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderLeft: '3px solid #0F172A',
              borderRadius: '8px',
              padding: '12px 14px',
              marginBottom: '18px',
            }}
          >
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0F172A', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
              Langkah Aktivasi / Perpanjangan
            </div>
            <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '0.8rem', color: '#475569', lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <li>Hubungi <strong>Admin ZentryX</strong> untuk informasi paket atau aktivasi akses.</li>
              <li>Infokan email akun Anda (<strong style={{ color: '#0F172A' }}>{userEmail || 'email terdaftar'}</strong>) ke Admin.</li>
              <li>Setelah dikonfirmasi aktif, tekan tombol <strong>Cek Status Akun</strong> di bawah.</li>
            </ol>
          </div>

          {refreshMessage && (
            <div
              style={{
                marginBottom: '14px',
                padding: '9px 12px',
                borderRadius: '8px',
                backgroundColor: '#FFFBEB',
                border: '1px solid #FDE68A',
                color: '#B45309',
                fontSize: '0.78rem',
                fontWeight: 600,
                textAlign: 'center',
              }}
            >
              {refreshMessage}
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              onClick={() => fetchAccountStatus(true)}
              disabled={refreshing || signingOut}
              style={{
                width: '100%',
                padding: '11px 16px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#0F172A',
                color: '#FFFFFF',
                fontSize: '0.88rem',
                fontWeight: 700,
                cursor: refreshing ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                opacity: refreshing ? 0.75 : 1,
              }}
            >
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              <span>{refreshing ? 'Memeriksa Status...' : 'Cek Status Akun'}</span>
            </button>

            <button
              type="button"
              onClick={handleBackToLogin}
              disabled={signingOut || refreshing}
              style={{
                width: '100%',
                padding: '10px 16px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#334155',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: signingOut ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <LogOut size={15} color="#64748B" />
              <span>{signingOut ? 'Keluar...' : 'Keluar & Kembali ke Halaman Login'}</span>
            </button>
          </div>
        </div>
      </div>

      <p style={{ marginTop: '16px', fontSize: '0.75rem', color: '#94A3B8', textAlign: 'center' }}>
        ZentryX Portal Internal &bull; Zyntaxera
      </p>
    </div>
  );
}
