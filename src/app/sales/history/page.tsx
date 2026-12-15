import { getCachedAuthContext } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import HistoryClient from "@/components/HistoryClient";

export const dynamic = 'force-dynamic';

function extractSalesNameManual(vas: unknown): string | null {
  if (!vas) return null;
  try {
    const parsed = typeof vas === 'string' ? JSON.parse(vas) : vas;
    if (parsed && typeof parsed === 'object' && 'salesNameManual' in parsed) {
      const name = (parsed as { salesNameManual?: unknown }).salesNameManual;
      return typeof name === 'string' && name.trim() !== '' ? name : null;
    }
  } catch {
    // Abaikan jika format vas bukan JSON valid
  }
  return null;
}

export default async function SalesHistoryPage() {
  const { supabase, user } = await getCachedAuthContext();

  if (!user) {
    redirect("/login");
  }

  // Fetch riwayat (ekstrak salesNameManual di server dan buang blob vas agar payload ke browser tetap ringan)
  const { data: submissions, error } = await supabase
    .from("submissions")
    .select("id, nama_lengkap, paket_layanan, paket_spec, promo, is_draft, created_at, pdf_url, vas")
    .eq("sales_id", user.id)
    .neq("status_pemasangan", "Deleted")
    .order('created_at', { ascending: false });

  if (error) {
    return <div style={{ color: 'var(--error)', padding: 'var(--spacing-xl)' }}>Terjadi kesalahan saat memuat data: {error.message}</div>;
  }

  const sanitizedSubmissions = (submissions || []).map(({ vas, ...rest }: any) => ({
    ...rest,
    sales_name_manual: extractSalesNameManual(vas),
  }));

  return <HistoryClient initialSubmissions={sanitizedSubmissions} />;
}
