import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

function formatPhoneTo62(raw?: string | null): string {
  if (!raw) return "-";
  let digits = String(raw).replace(/\D/g, "");
  if (!digits) return "-";

  if (digits.startsWith("620")) {
    digits = "62" + digits.slice(3);
  } else if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  } else if (!digits.startsWith("62")) {
    digits = "62" + digits;
  }

  return digits;
}

function formatBirthDate(raw?: string | null): string {
  if (!raw) return "-";
  const trimmed = String(raw).trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
  }
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return trimmed;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatGenerateDateTime(raw?: string | null): string {
  if (!raw) return "-";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "-";
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const dd = String(wib.getUTCDate()).padStart(2, "0");
  const mm = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = wib.getUTCFullYear();
  const hh = String(wib.getUTCHours()).padStart(2, "0");
  const min = String(wib.getUTCMinutes()).padStart(2, "0");
  return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
}

function formatCleanAddress(raw?: string | null): string {
  if (!raw) return "-";
  const cleaned = String(raw)
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join(", ");
  return cleaned || "-";
}

function formatService(paketLayanan?: string | null, paketSpec?: string | null): string {
  if (!paketLayanan && !paketSpec) return "-";
  const base =
    paketLayanan === "Fiber"
      ? "Fiber"
      : paketLayanan === "Safe"
        ? "Safe"
        : paketLayanan === "Soho"
          ? "Pro"
          : (paketLayanan || "").trim();
  const spec = (paketSpec || "").trim();
  return [base, spec].filter(Boolean).join(" ") || "-";
}

function parseVasExtras(vas: unknown): { salesNameManual?: string; leaderNameManual?: string } {
  if (!vas) return {};
  try {
    const parsed = typeof vas === "string" ? JSON.parse(vas) : vas;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      return {
        salesNameManual: typeof obj.salesNameManual === "string" ? obj.salesNameManual.trim() : undefined,
        leaderNameManual: typeof obj.leaderNameManual === "string" ? obj.leaderNameManual.trim() : undefined,
      };
    }
  } catch {
    // ignore non-JSON vas values
  }
  return {};
}

function resolveLegacyTlByEmail(email?: string): string | null {
  switch ((email || "").toLowerCase()) {
    case "demo_sales@zentry.com":
      return "-";
    case "alfath_sales@zentry.com":
      return "Alfath Nugraha N. A.";
    case "iz_sales@zentry.com":
      return "Iz Timisela";
    case "bima_sales@zentry.com":
      return "Bima Giri Pangestu";
    case "fachry_sales@zentry.com":
      return "Fachry Suryari";
    case "ramadhani_sales@zentry.com":
      return "Ramadhani Alvian Sandy";
    case "parulian_sales@zentry.com":
      return "Parulian Butar Butar";
    case "ayi_cro@zentry.com":
      return "Muhammad Ayi N. H.";
    default:
      return null;
  }
}

export async function GET(req: NextRequest) {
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

    const { searchParams } = req.nextUrl;
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";
    const includeDrafts = searchParams.get("includeDrafts") === "true";

    const adminAuth = getSupabaseAdmin();

    // Fetch submissions and users in parallel
    let subQuery = adminAuth
      .from("submissions")
      .select(
        "id, nama_lengkap, ktp, tanggal_lahir, alamat, telp_selular, username_zentry, paket_layanan, paket_spec, sales_id, vas, is_draft, status_pemasangan, created_at"
      )
      .neq("status_pemasangan", "Deleted")
      .order("created_at", { ascending: false });

    if (!includeDrafts) {
      subQuery = subQuery.eq("is_draft", false);
    }
    if (startDate) {
      subQuery = subQuery.gte("created_at", new Date(`${startDate}T00:00:00+07:00`).toISOString());
    }
    if (endDate) {
      subQuery = subQuery.lte("created_at", new Date(`${endDate}T23:59:59.999+07:00`).toISOString());
    }

    const [{ data: submissions, error: subError }, { data: usersList, error: usersError }] = await Promise.all([
      subQuery,
      adminAuth.from("users").select("id, full_name, role, supervisor_id"),
    ]);

    if (subError) throw subError;
    if (usersError) throw usersError;

    // Fetch auth emails so legacy shared accounts resolve their TL name accurately
    const emailMap = new Map<string, string>();
    let page = 1;
    while (true) {
      const { data: authData, error: authErr } = await adminAuth.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      if (authErr) throw authErr;
      authData.users.forEach((u) => {
        if (u.email) emailMap.set(u.id, u.email);
      });
      if (authData.users.length < 1000) break;
      page += 1;
    }

    const userMap = new Map<string, { id: string; full_name: string; role: string; supervisor_id: string | null }>();
    (usersList || []).forEach((u: any) => {
      userMap.set(u.id, u);
    });

    const rows = (submissions || []).map((sub: any) => {
      const salesUser = sub.sales_id ? userMap.get(sub.sales_id) : undefined;
      const supervisorUser = salesUser?.supervisor_id ? userMap.get(salesUser.supervisor_id) : undefined;
      const salesEmail = sub.sales_id ? emailMap.get(sub.sales_id) : undefined;
      const extras = parseVasExtras(sub.vas);

      const namaSales = extras.salesNameManual || salesUser?.full_name || "-";
      const legacyTl = resolveLegacyTlByEmail(salesEmail);
      const namaTl =
        extras.leaderNameManual ||
        supervisorUser?.full_name ||
        legacyTl ||
        (salesUser?.role === "Sales" ? "Windih Niswanti Yanna" : "-");

      return {
        id: sub.id,
        created_at: sub.created_at,
        waktu_generate: formatGenerateDateTime(sub.created_at),
        is_draft: Boolean(sub.is_draft),
        nama_lengkap: (sub.nama_lengkap || "").trim() || "-",
        nik: (sub.ktp || "").trim() || "-",
        tanggal_lahir: formatBirthDate(sub.tanggal_lahir),
        alamat: formatCleanAddress(sub.alamat),
        no_hp: formatPhoneTo62(sub.telp_selular),
        username: (sub.username_zentry || "").trim() || "-",
        service: formatService(sub.paket_layanan, sub.paket_spec),
        nama_sales: namaSales,
        nama_tl: namaTl,
      };
    });

    return NextResponse.json({ rows });
  } catch (error: any) {
    console.error("Developer export error:", error);
    return NextResponse.json({ error: error.message || "Gagal mengambil data" }, { status: 500 });
  }
}
