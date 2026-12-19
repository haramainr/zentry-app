"use client";

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { RefreshCw, LogOut, Loader2 } from 'lucide-react';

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
        .select('role, subscription_status, subscription_end_date')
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
        setRefreshMessage('Status akun masih belum aktif.');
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
      <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#475569', fontSize: '0.88rem', fontWeight: 500 }}>
          <Loader2 size={16} className="animate-spin" color="#0F172A" />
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
        dotColor: '#D97706',
        kicker: 'Masa Aktif Berakhir',
        title: 'Perpanjang Akses Akun',
        subtitle:
          'Masa aktif akun ini telah habis atau belum dimulai. Hubungi Admin ZentryX dengan menyebutkan email di bawah untuk aktivasi ulang.',
        statusText: status === 'Pending Payment' ? 'Menunggu Pembayaran' : 'Lisensi Berakhir',
      }
    : isPendingApproval
      ? {
          dotColor: '#0284C7',
          kicker: 'Menunggu Aktivasi',
          title: 'Akun Belum Diaktifkan',
          subtitle:
            'Pendaftaran Anda sudah tercatat. Hubungi Admin ZentryX dengan menyebutkan email di bawah untuk persetujuan akun.',
          statusText: 'Pending Approval',
        }
      : {
          dotColor: '#DC2626',
          kicker: 'Akses Ditangguhkan',
          title: 'Akun Dinonaktifkan Sementara',
          subtitle:
            'Akses ke portal saat ini ditangguhkan oleh Administrator. Hubungi Admin ZentryX untuk konfirmasi status akun Anda.',
          statusText: status || 'Suspended',
        };

  const formattedEndDate = formatEndDate(profile?.subscription_end_date);

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F8FAFC',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(16px, 4vw, 28px)',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '440px',
          backgroundColor: '#FFFFFF',
          borderRadius: '8px',
          border: '1px solid #E2E8F0',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
          padding: 'clamp(20px, 5vw, 28px)',
        }}
      >
        {/* Clean Brand Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '16px',
            marginBottom: '20px',
            borderBottom: '1px solid #E2E8F0',
          }}
        >
          <Image
            src="/zentryx-logo.png"
            width={130}
            height={34}
            alt="ZentryX"
            priority
            style={{ width: 'auto', height: '28px', objectFit: 'contain' }}
          />
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.75rem',
              fontWeight: 600,
              color: '#475569',
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: statusConfig.dotColor,
                display: 'inline-block',
              }}
            />
            <span>{statusConfig.kicker}</span>
          </span>
        </div>

        {/* Direct Message */}
        <h1 style={{ margin: '0 0 8px 0', fontSize: '1.25rem', fontWeight: 700, color: '#0F172A', letterSpacing: '-0.02em' }}>
          {statusConfig.title}
        </h1>
        <p style={{ margin: '0 0 20px 0', fontSize: '0.86rem', color: '#475569', lineHeight: 1.55 }}>
          {statusConfig.subtitle}
        </p>

        {/* Clean Key-Value Account Table (No nested boxes) */}
        <div style={{ borderTop: '1px solid #E2E8F0', borderBottom: '1px solid #E2E8F0', marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 0', fontSize: '0.84rem' }}>
            <span style={{ color: '#64748B', flexShrink: 0 }}>Email</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <span style={{ color: '#0F172A', fontWeight: 600, wordBreak: 'break-all', textAlign: 'right' }}>
                {userEmail || '-'}
              </span>
              {userEmail && (
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: copiedEmail ? '#059669' : '#0284C7',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {copiedEmail ? 'Tersalin' : 'Salin'}
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 0', borderTop: '1px solid #F1F5F9', fontSize: '0.84rem' }}>
            <span style={{ color: '#64748B' }}>Status</span>
            <span style={{ color: '#0F172A', fontWeight: 600 }}>{statusConfig.statusText}</span>
          </div>

          {formattedEndDate && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 0', borderTop: '1px solid #F1F5F9', fontSize: '0.84rem' }}>
              <span style={{ color: '#64748B' }}>Berakhir</span>
              <span style={{ color: '#0F172A', fontWeight: 600 }}>{formattedEndDate}</span>
            </div>
          )}
        </div>

        {refreshMessage && (
          <p style={{ margin: '0 0 14px 0', fontSize: '0.8rem', color: '#B45309', fontWeight: 500 }}>
            {refreshMessage}
          </p>
        )}

        {/* Action Row */}
        <div className="stack-mobile" style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            onClick={handleBackToLogin}
            disabled={signingOut || refreshing}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '7px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#334155',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: signingOut ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
            }}
          >
            <LogOut size={15} color="#64748B" />
            <span>{signingOut ? 'Keluar...' : 'Keluar ke Login'}</span>
          </button>

          <button
            type="button"
            onClick={() => fetchAccountStatus(true)}
            disabled={refreshing || signingOut}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '7px',
              border: '1px solid #0F172A',
              backgroundColor: '#0F172A',
              color: '#FFFFFF',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: refreshing ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              opacity: refreshing ? 0.75 : 1,
            }}
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            <span>{refreshing ? 'Memeriksa...' : 'Cek Status'}</span>
          </button>
        </div>
      </div>

      <div style={{ marginTop: '14px', fontSize: '0.74rem', color: '#94A3B8' }}>
        ZentryX &bull; Zyntaxera
      </div>
    </div>
  );
}
