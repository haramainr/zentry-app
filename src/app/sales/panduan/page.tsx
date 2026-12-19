import Link from "next/link";
import { FilePlus2, Camera, History, ArrowUpRight, CheckCircle2 } from "lucide-react";

const GUIDE_SECTIONS = [
  {
    step: "01",
    title: "Data Pelanggan & Scan e-KTP",
    points: [
      "Gunakan tombol Kamera atau Galeri pada bagian Scan e-KTP Otomatis untuk mengisi NIK, Nama, dan Tempat/Tanggal Lahir.",
      "Pastikan NIK berjumlah 16 digit angka serta nomor HP utama aktif WhatsApp.",
    ],
  },
  {
    step: "02",
    title: "Format Alamat 3 Baris (Wajib Sesuai Home ID)",
    points: [
      "Baris 1: Nama perumahan/komplek (jika ada), lalu tekan Enter.",
      "Baris 2: Nama jalan, RT/RW, dan nomor rumah, lalu tekan Enter.",
      "Baris 3: Kelurahan/Desa - Kecamatan dengan pemisah strip (contoh: AREN JAYA - BEKASI TIMUR).",
    ],
  },
  {
    step: "03",
    title: "Service, Promo, VAS & Perangkat",
    points: [
      "Pilih area Servis dan Promo (Bulanan atau Advance Payment) yang berlaku untuk lokasi pelanggan.",
      "Pilih paket utama (CBN Fiber / Fiber Safe / Fiber Pro) beserta kecepatannya, lalu tambahkan VAS atau STB jika diperlukan.",
    ],
  },
  {
    step: "04",
    title: "HID, Titik Koordinat & Jadwal Pemasangan",
    points: [
      "Masukkan Homepass ID sesuai format (contoh: 11830H000.1.00104 atau REQHID jika sedang request).",
      "Centang Pemasangan Secepatnya (ASAP) aktif otomatis; hapus centang jika pelanggan memilih tanggal dan jam tertentu.",
      "Kolom Catatan (Notes) / Promo Tertulis terisi otomatis mengikuti promo terpilih.",
    ],
  },
  {
    step: "05",
    title: "Finalisasi: Salin WA, PDF/JPG & SPPB",
    points: [
      "Pastikan tanda tangan pelanggan dan nama Sales sudah sesuai (untuk akun Manual TL, lengkapi nama dan tanda tangan Team Leader).",
      "Gunakan Salin WA untuk menyalin format pendaftaran ke grup (tersedia pilihan catatan pemasangan akun kedua di alamat sama/berbeda).",
      "Klik Simpan & Terbitkan (JPG) atau Unduh PDF untuk mencetak formulir, serta opsi SPPB bila diperlukan.",
    ],
  },
  {
    step: "06",
    title: "Timestamp Foto Rumah Pelanggan",
    points: [
      "Buka menu Timestamp Foto untuk menempelkan waktu, peta mini, alamat, dan koordinat pada foto rumah.",
      "Gunakan link ShareLoc WA, tombol Pakai GPS Saya, atau Pilih di Peta untuk menggeser pin secara presisi ke titik rumah.",
    ],
  },
];

export default function PanduanPenggunaan() {
  return (
    <div
      className="animate-fade-in"
      style={{
        maxWidth: '880px',
        margin: '0 auto',
        padding: 'clamp(14px, 3vw, 28px)',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
      }}
    >
      <header style={{ paddingBottom: '14px', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.25rem, 4vw, 1.6rem)', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.4px' }}>
            Panduan Pengisian ZentryX
          </h1>
          <p style={{ fontSize: '0.86rem', color: '#64748B', margin: '4px 0 0 0', fontWeight: 500 }}>
            Alur singkat pengisian formulir pendaftaran, timestamp foto, dan pengiriman format ke Admin.
          </p>
        </div>
        <Link
          href="/sales/form"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '9px 14px',
            borderRadius: '8px',
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            fontSize: '0.82rem',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          <FilePlus2 size={15} />
          <span>Buka Form Pendaftaran</span>
        </Link>
      </header>

      {/* Guide Steps */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {GUIDE_SECTIONS.map((sec) => (
          <details
            key={sec.step}
            open={sec.step === "01" || sec.step === "02"}
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '10px',
              padding: '14px 16px',
            }}
          >
            <summary
              style={{
                fontWeight: 700,
                fontSize: '0.94rem',
                color: '#0F172A',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                listStyle: 'none',
              }}
            >
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  color: '#0F172A',
                  backgroundColor: '#F1F5F9',
                  border: '1px solid #E2E8F0',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontFamily: 'monospace',
                }}
              >
                {sec.step}
              </span>
              <span>{sec.title}</span>
            </summary>

            <ul style={{ margin: '12px 0 2px 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {sec.points.map((pt, idx) => (
                <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.84rem', color: '#475569', lineHeight: 1.5 }}>
                  <CheckCircle2 size={15} color="#059669" style={{ flexShrink: 0, marginTop: '3px' }} />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>

      {/* Quick Links */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '10px',
          padding: '14px 16px',
        }}
      >
        <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '10px' }}>
          Akses Cepat Menu Sales
        </div>
        <div className="grid-mobile-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
          {[
            { href: '/sales/form', icon: FilePlus2, label: 'Form Pendaftaran' },
            { href: '/timestamp', icon: Camera, label: 'Timestamp Foto' },
            { href: '/sales/history', icon: History, label: 'Riwayat & Draft' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  backgroundColor: '#F8FAFC',
                  color: '#0F172A',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Icon size={15} color="#475569" />
                  <span>{item.label}</span>
                </span>
                <ArrowUpRight size={14} color="#94A3B8" />
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
