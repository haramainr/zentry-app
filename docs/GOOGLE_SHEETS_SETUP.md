# Panduan Koneksi ZentryX ke Google Sheets (Rekap & Tagihan Otomatis)

Setiap kali Sales men-generate PDF/JPG di ZentryX, data otomatis tersimpan ke tab **`Log_Generate`** dan langsung direkap di tab **`Rekap_Tagihan`** dengan tarif default **Rp 5.000** per pelanggan berstatus **`GOL / Aktif`**.

---

## Langkah 1 — Siapkan Google Sheet & Apps Script

1. Buka [Google Sheets](https://sheets.new) dan buat spreadsheet baru (misal beri nama `Tagihan ZentryX`).
2. Klik menu **Extensions → Apps Script**.
3. Hapus isi editor bawaan (`function myFunction() {}`), lalu copy-paste seluruh isi file [`google-sheets-apps-script.gs`](./google-sheets-apps-script.gs).
4. Klik ikon **Save** (`Ctrl+S`).
5. Di toolbar atas Apps Script, pastikan dropdown fungsi di sebelah tombol **Run** memilih **`setupSheets`**, lalu klik **Run**.
   - Saat diminta izin (*Authorization required*), klik **Review Permissions → pilih akun Google kamu → Advanced → Go to ... (unsafe) → Allow**.
   - Setelah selesai, cek Google Sheet kamu: tab **`Log_Generate`** dan **`Rekap_Tagihan`** sudah otomatis terbuat lengkap dengan dropdown status & rumus tagihan.

---

## Langkah 2 — Deploy sebagai Webhook

1. Di editor Apps Script, klik **Deploy → New deployment**.
2. Klik ikon gerigi di samping *Select type* → pilih **Web app**.
3. Isi pengaturan:
   - **Description:** `ZentryX Sync`
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Klik **Deploy**, lalu **Copy** URL **Web app** yang muncul (`https://script.google.com/macros/s/.../exec`).

---

## Langkah 3 — Pasang URL ke ZentryX (Lokal & Vercel)

Tambahkan environment variable berikut ke `.env.local` (untuk lokal) dan ke **Vercel → Project Settings → Environment Variables**:

```env
GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/ISI_URL_KAMU/exec
```

*(Opsional)* Jika ingin webhook dilindungi secret tambahan:
- Di Apps Script: **Project Settings → Script Properties → Add script property** dengan key `WEBHOOK_SECRET`.
- Di Vercel / `.env.local`: tambahkan `GOOGLE_SHEETS_WEBHOOK_SECRET=nilai_sama_persis`.

Setelah disimpan di Vercel, lakukan **Redeploy** agar env var aktif.

---

## Cara Pakai Saat Rekap Akhir Bulan

1. Buka tab **`Log_Generate`** — semua data yang pernah di-generate sales otomatis masuk dengan status awal **`Pending`**.
2. Jika ada sel **NIK** berwarna kuning muda, artinya NIK tersebut tercatat lebih dari 1 kali (misal hasil revisi).
3. Cocokkan dengan data aktivasi CBN kamu, lalu ubah kolom **Status** menjadi:
   - **`GOL / Aktif`** → otomatis terhitung **Rp 5.000** ke tagihan.
   - **`Batal / Reject`** / **`Duplikat / Revisi`** / **`Pending`** → tidak ditagih.
4. Buka tab **`Rekap_Tagihan`** untuk melihat **Total Tagihan (Rp)** secara keseluruhan, per **Team Leader**, dan per **Sales** (bisa difilter per bulan lewat sel `B4`, misal `2026-12`, atau `ALL` untuk semua bulan).

---

## Memindahkan Data Lama ke Google Sheet (Sinkronisasi Massal)

Di halaman Developer **Tarikan Data Excel** (`/developer/export`), tersedia tombol biru **Kirim ke Google Sheet**.
- Data yang tampil sesuai filter saat itu akan dikirim sekaligus ke tab `Log_Generate`.
- Baris yang `Submission ID`-nya sudah ada di Sheet otomatis dilewati sehingga aman diklik berkali-kali tanpa membuat duplikat.
- Jika kamu baru memperbarui isi `Code.gs` dari versi sebelumnya, pilih **Deploy → Kelola deployment → ikon Pensil (Edit) → Versi baru → Terapkan** (URL tetap sama, tidak perlu ubah env var Vercel).

