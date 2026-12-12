"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function SuspendedPage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [userEmail, setUserEmail] = useState<string>('');

  useEffect(() => {
    async function checkStatus() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }

      setUserEmail(user.email || '');

      const { data: userData } = await supabase
        .from('users')
        .select('subscription_status, subscription_end_date')
        .eq('id', user.id)
        .single();

      setProfile(userData);
      setLoading(false);
    }

    checkStatus();
  }, [router, supabase]);

  if (loading) {
    return <div className="flex items-center justify-center" style={{ minHeight: '100vh', backgroundColor: 'var(--bg-color)' }}>Loading...</div>;
  }

  const status = profile?.subscription_status;

  return (
    <div className="flex items-center justify-center" style={{ minHeight: '100vh', backgroundColor: 'var(--bg-color)', padding: 'var(--spacing-md)' }}>
      <div className="card" style={{ maxWidth: '500px', width: '100%', textAlign: 'center', padding: 'var(--spacing-xl)' }}>

        {status === 'Pending Payment' || status === 'Expired' || (profile?.subscription_end_date && new Date(profile.subscription_end_date) < new Date()) ? (
          <>
            <h1 className="h2" style={{ color: 'var(--text-primary)', marginBottom: 'var(--spacing-md)' }}>Masa Aktif Belum Dimulai / Habis</h1>
            <p className="text-body" style={{ marginBottom: 'var(--spacing-md)', color: 'var(--text-secondary)' }}>
              Untuk mulai menggunakan atau memperpanjang akses ZEntry, silakan hubungi <strong>Admin ZEntry</strong> untuk mendapatkan informasi paket langganan.
            </p>
            <div style={{ backgroundColor: '#fff5f5', padding: 'var(--spacing-md)', borderRadius: 'var(--radius-md)', marginBottom: 'var(--spacing-lg)', border: '1px solid #fed7d7' }}>
              <p style={{ fontWeight: 600, marginBottom: '8px', color: '#e53e3e' }}>Cara Aktivasi / Perpanjangan:</p>
              <ol style={{ textAlign: 'left', paddingLeft: '20px', color: 'var(--text-secondary)', margin: 0, fontSize: '0.9rem' }}>
                <li style={{ marginBottom: '6px' }}>Hubungi <strong>Admin ZEntry</strong> untuk informasi paket &amp; proses berlangganan.</li>
                <li style={{ marginBottom: '6px' }}>
                  Infokan email akun ini kepada Admin{userEmail ? <>: <strong>{userEmail}</strong></> : '.'}
                </li>
                <li>Setelah dikonfirmasi, Admin akan mengaktifkan akses akun Anda.</li>
              </ol>
            </div>

            <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => window.location.reload()}>
              Refresh Status Akun
            </button>
          </>
        ) : profile?.subscription_status === 'Pending Approval' ? (
          <>
            <h1 className="h2" style={{ color: '#F59E0B', marginBottom: 'var(--spacing-md)' }}>Menunggu Aktivasi</h1>
            <p className="text-body" style={{ marginBottom: 'var(--spacing-xl)' }}>
              Pendaftaran Anda berhasil! Namun, akun Anda masih berstatus <strong>Pending</strong>. Silakan hubungi Admin atau Developer untuk mengaktifkan akun Anda agar dapat mengakses sistem.
            </p>
            <button className="btn btn-outline" style={{ width: '100%', marginBottom: '16px' }} onClick={() => window.location.reload()}>
              Refresh Status
            </button>
          </>
        ) : (
          <>
            <h1 className="h2" style={{ color: 'red', marginBottom: 'var(--spacing-md)' }}>Akses Ditangguhkan</h1>
            <p className="text-body" style={{ marginBottom: 'var(--spacing-xl)' }}>
              Akun Anda telah ditangguhkan oleh Administrator. Silakan hubungi tim dukungan ZEntry.
            </p>
          </>
        )}

        <div style={{ marginTop: 'var(--spacing-xl)' }}>
          <Link href="/">
            <button className="btn btn-secondary" style={{ width: '100%' }}>Kembali ke Halaman Utama</button>
          </Link>
        </div>
      </div>
    </div>
  );
}
