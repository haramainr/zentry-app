export function formatPhoneTo62(raw?: string | null): string {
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

export function formatBirthDate(raw?: string | null): string {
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

export function formatGenerateDateTime(raw?: string | null): string {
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

export function formatWibMonth(raw?: string | null): string {
  if (!raw) return "-";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "-";
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const mm = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = wib.getUTCFullYear();
  return `${yyyy}-${mm}`;
}

export function formatCleanAddress(raw?: string | null): string {
  if (!raw) return "-";
  const cleaned = String(raw)
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join(", ");
  return cleaned || "-";
}

export function formatService(
  paketLayanan?: string | null,
  paketSpec?: string | null,
  area?: string | null
): string {
  if (!paketLayanan && !paketSpec) return "-";
  const base =
    paketLayanan === "Fiber"
      ? "Fiber"
      : paketLayanan === "Safe"
        ? "Safe"
        : paketLayanan === "Soho"
          ? (area === "SOHO" ? "SOHO" : "Pro")
          : (paketLayanan || "").trim();
  const spec = (paketSpec || "").trim();
  return [base, spec].filter(Boolean).join(" ") || "-";
}
