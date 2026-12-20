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
  ktp?: string | null;
  tanggalLahir?: string | null;
  alamat?: string | null;
  telpSelular?: string | null;
  namaSales?: string | null;
  namaTl?: string | null;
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

  const payload = {
    ...(webhookSecret ? { secret: webhookSecret } : {}),
    waktuGenerate: formatGenerateDateTime(nowIso),
    bulan: formatWibMonth(nowIso),
    namaLengkap: (input.namaLengkap || "").trim() || "-",
    username: (input.username || "").trim() || "-",
    service: formatService(input.paketLayanan, input.paketSpec),
    nik: (input.ktp || "").replace(/[^0-9]/g, "") || (input.ktp || "").trim() || "-",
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
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Google Sheets webhook returned non-OK:", res.status, errText);
    }
  } catch (err: any) {
    console.error("Google Sheets webhook sync failed:", err?.message || err);
  }
}
