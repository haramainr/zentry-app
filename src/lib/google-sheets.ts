import {
  formatBirthDate,
  formatCleanAddress,
  formatGenerateDateTime,
  formatPhoneTo62,
  formatService,
  formatWibMonth,
} from "@/lib/export-formatters";

export interface GenerateSheetInput {
  submissionId?: string | null;
  namaLengkap?: string | null;
  username?: string | null;
  paketLayanan?: string | null;
  paketSpec?: string | null;
  area?: string | null;
  ktp?: string | null;
  tanggalLahir?: string | null;
  alamat?: string | null;
  telpSelular?: string | null;
  namaSales?: string | null;
  namaTl?: string | null;
}

export interface SheetRowPayload {
  waktuGenerate: string;
  bulan: string;
  namaLengkap: string;
  username: string;
  service: string;
  nik: string;
  tanggalLahir: string;
  alamat: string;
  noHp: string;
  namaSales: string;
  namaTl: string;
  status: string;
  submissionId: string;
}

/**
 * Mengirim log generate ke Google Apps Script webhook secara non-blocking
 * (timeout singkat + try/catch agar tidak mengganggu download PDF user).
 */
export async function syncGenerateToGoogleSheet(input: GenerateSheetInput): Promise<void> {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim();
  if (!webhookUrl) return;

  const nowIso = new Date().toISOString();
  const webhookSecret = process.env.GOOGLE_SHEETS_WEBHOOK_SECRET?.trim();

  const payload: SheetRowPayload & { secret?: string } = {
    ...(webhookSecret ? { secret: webhookSecret } : {}),
    waktuGenerate: formatGenerateDateTime(nowIso),
    bulan: formatWibMonth(nowIso),
    namaLengkap: (input.namaLengkap || "").trim() || "-",
    username: (input.username || "").trim() || "-",
    service: formatService(input.paketLayanan, input.paketSpec, input.area),
    nik: (input.ktp || "").toUpperCase().replace(/[^A-Z0-9]/g, "") || (input.ktp || "").trim() || "-",
    tanggalLahir: formatBirthDate(input.tanggalLahir),
    alamat: formatCleanAddress(input.alamat),
    noHp: formatPhoneTo62(input.telpSelular),
    namaSales: (input.namaSales || "").trim() || "-",
    namaTl: (input.namaTl || "").trim() || "-",
    status: "Pending",
    submissionId: (input.submissionId || "").trim() || "-",
  };

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Google Sheets webhook returned non-OK:", res.status, errText);
    }
  } catch (err: any) {
    console.error("Google Sheets webhook sync failed:", err?.message || err);
  }
}

/**
 * Mengirim banyak baris sekaligus dari panel Developer ke Google Sheets
 * (dengan cek health/supportsBulk agar script lama tidak terisi baris kosong).
 */
export async function syncBatchToGoogleSheet(
  rows: SheetRowPayload[]
): Promise<{ added: number; skipped: number }> {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    throw new Error(
      "GOOGLE_SHEETS_WEBHOOK_URL belum disetel di Environment Variables (.env.local / Vercel)."
    );
  }

  // Cek kesiapan webhook & dukungan bulkSync
  const pingRes = await fetch(webhookUrl, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
  });
  const pingText = await pingRes.text();
  let pingJson: any = null;
  try {
    pingJson = JSON.parse(pingText);
  } catch {
    throw new Error(
      "Webhook Google Sheet mengembalikan HTML (kemungkinan minta login Google). Pastikan 'Yang memiliki akses' saat Deploy diset ke 'Siapa saja'."
    );
  }

  if (!pingJson?.ok) {
    throw new Error("Webhook Google Sheet tidak merespons dengan status OK.");
  }

  if (!pingJson?.supportsBulk) {
    throw new Error(
      "Apps Script di Google Sheet masih versi lama. Copy-paste ulang isi docs/google-sheets-apps-script.gs ke Code.gs, lalu Deploy -> Kelola deployment -> Edit -> Versi baru."
    );
  }

  const webhookSecret = process.env.GOOGLE_SHEETS_WEBHOOK_SECRET?.trim();
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(webhookSecret ? { secret: webhookSecret } : {}),
      action: "bulkSync",
      rows,
    }),
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
  });

  const bodyText = await res.text();
  let parsed: any = null;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    throw new Error("Respons Google Sheets tidak valid saat sinkronisasi massal.");
  }

  if (!res.ok || !parsed?.ok) {
    throw new Error(parsed?.error || `Gagal kirim ke Google Sheet (status ${res.status}).`);
  }

  return {
    added: Number(parsed.added) || 0,
    skipped: Number(parsed.skipped) || 0,
  };
}
