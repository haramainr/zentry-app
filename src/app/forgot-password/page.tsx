"use client";

import Image from "next/image";
import Link from "next/link";
import Footer from "@/components/Footer";

export default function ForgotPasswordPage() {
  return (
    <div className="flex flex-col" style={{ minHeight: '100vh', backgroundColor: 'var(--bg-color)' }}>
      <main className="flex items-center justify-center" style={{ flex: 1, padding: 'var(--spacing-md)' }}>
        <div className="card" style={{ maxWidth: '420px', width: '100%', textAlign: 'center', padding: '28px 24px' }}>
          <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'center' }}>
            <Image src="/zentryx-logo.png" alt="ZentryX Logo" width={180} height={46} priority style={{ objectFit: 'contain' }} />
          </div>

          <h1 className="h2" style={{ marginBottom: '8px' }}>Lupa Password</h1>
          <p className="text-body" style={{ color: 'var(--text-secondary)', marginBottom: '18px', fontSize: '0.9rem', lineHeight: 1.55 }}>
            Username login di ZentryX tidak menggunakan alamat email aktif, sehingga reset password tidak dikirim melalui email.
          </p>

          <div
            style={{
              backgroundColor: '#F8FAFC',
              border: '1px solid #CBD5E1',
              borderRadius: '8px',
              padding: '14px 16px',
              textAlign: 'left',
              fontSize: '0.86rem',
              color: '#334155',
              lineHeight: 1.55,
              marginBottom: '20px',
            }}
          >
            Silakan hubungi <strong>Developer / Admin ZentryX</strong> dengan menyertakan <strong>Nama Lengkap</strong> dan <strong>Username Login</strong> Anda untuk dibuatkan password baru melalui panel User Management.
          </div>

          <Link
            href="/login"
            className="btn btn-primary"
            style={{ display: 'block', width: '100%', textDecoration: 'none', textAlign: 'center' }}
          >
            Kembali ke Halaman Login
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
