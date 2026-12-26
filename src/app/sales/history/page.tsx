import { getCachedAuthContext } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import HistoryClient from "@/components/HistoryClient";

export const dynamic = 'force-dynamic';

const JMS_AREAS = ['PIK 1 JMS', 'PIK 2 JMS', 'Golf Island', 'SOHO'];

function extractVasSummary(vas: unknown): { salesNameManual: string | null; area: string | null } {
  if (!vas) return { salesNameManual: null, area: null };
  try {
    const parsed = typeof vas === 'string' ? JSON.parse(vas) : vas;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const obj = parsed as { salesNameManual?: unknown; area?: unknown };
      const salesNameManual =
        typeof obj.salesNameManual === 'string' && obj.salesNameManual.trim() !== ''
          ? obj.salesNameManual.trim()
          : null;
      const area =
        typeof obj.area === 'string' && obj.area.trim() !== ''
          ? obj.area.trim()
          : null;
      return { salesNameManual, area };
    }
  } catch {
    // Abaikan jika format vas bukan JSON valid
  }
  return { salesNameManual: null, area: null };
}

export default async function SalesHistoryPage() {
  const { supabase, user } = await getCachedAuthContext();

  if (!user) {
    redirect("/login");
  }

  // Fetch riwayat (ekstrak ringkasan vas di server dan buang blob vas agar payload ke browser tetap ringan)
  const { data: submissions, error } = await supabase
    .from("submissions")
    .select("id, nama_lengkap, paket_layanan, paket_spec, promo, is_draft, created_at, pdf_url, vas")
    .eq("sales_id", user.id)
    .neq("status_pemasangan", "Deleted")
    .order('created_at', { ascending: false });

  if (error) {
    return <div style={{ color: 'var(--error)', padding: 'var(--spacing-xl)' }}>Terjadi kesalahan saat memuat data: {error.message}</div>;
  }

  const sanitizedSubmissions = (submissions || []).map(({ vas, ...rest }: any) => {
    const { salesNameManual, area } = extractVasSummary(vas);
    const isJms = Boolean(
      (area && JMS_AREAS.includes(area)) ||
      (typeof rest.promo === 'string' && /\b(PIK|JMS|Golf Island)\b/i.test(rest.promo))
    );
    return {
      ...rest,
      sales_name_manual: salesNameManual,
      area,
      is_jms: isJms,
    };
  });

  return <HistoryClient initialSubmissions={sanitizedSubmissions} />;
}
