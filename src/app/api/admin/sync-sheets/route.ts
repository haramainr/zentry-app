import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { formatGenerateDateTime, formatWibMonth } from "@/lib/export-formatters";
import { SheetRowPayload, syncBatchToGoogleSheet } from "@/lib/google-sheets";

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "Developer") {
      return NextResponse.json({ error: "Forbidden. Developer only." }, { status: 403 });
    }

    const body = await req.json();
    const rawRows = Array.isArray(body?.rows) ? body.rows : [];
    if (rawRows.length === 0) {
      return NextResponse.json({ error: "Tidak ada data untuk dikirim." }, { status: 400 });
    }

    const sheetRows: SheetRowPayload[] = rawRows.map((r: any) => ({
      waktuGenerate: r.waktu_generate || formatGenerateDateTime(r.created_at),
      bulan: formatWibMonth(r.created_at),
      namaLengkap: (r.nama_lengkap || "").trim() || "-",
      username: (r.username || "").trim() || "-",
      service: (r.service || "").trim() || "-",
      nik: (r.nik || "").trim() || "-",
      tanggalLahir: (r.tanggal_lahir || "").trim() || "-",
      alamat: (r.alamat || "").trim() || "-",
      noHp: (r.no_hp || "").trim() || "-",
      namaSales: (r.nama_sales || "").trim() || "-",
      namaTl: (r.nama_tl || "").trim() || "-",
      status: "Pending",
      submissionId: (r.id || "").trim() || "-",
    }));

    const result = await syncBatchToGoogleSheet(sheetRows);

    return NextResponse.json({
      success: true,
      added: result.added,
      skipped: result.skipped,
    });
  } catch (error: any) {
    console.error("Developer sync-sheets error:", error);
    return NextResponse.json(
      { error: error?.message || "Gagal mengirim data ke Google Sheet." },
      { status: 500 }
    );
  }
}
