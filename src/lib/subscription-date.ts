const WIB_TIMEZONE = 'Asia/Jakarta';

/**
 * Formats a Date or ISO string into a `YYYY-MM-DD` calendar string in WIB (Asia/Jakarta).
 */
export function toWibDateInputValue(value?: string | Date | null): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Converts a `YYYY-MM-DD` or ISO timestamp to `23:59:59` WIB (`+07:00`) as an ISO UTC string.
 */
export function endOfDayWibFromDateStr(value: string): string {
  const trimmed = value.trim();
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? trimmed
    : toWibDateInputValue(trimmed);
  if (!datePart) {
    return addDaysWibIso(30);
  }
  return new Date(`${datePart}T23:59:59+07:00`).toISOString();
}

/**
 * Adds `days` to `baseDateStr` (if today or in the future) or to today's WIB date,
 * returning the resulting `YYYY-MM-DD` string.
 */
export function addDaysWibDateStr(days: number, baseDateStr?: string | null): string {
  const todayWib = toWibDateInputValue(new Date());
  const anchor =
    baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr) && baseDateStr >= todayWib
      ? baseDateStr
      : todayWib;

  const [y, m, d] = anchor.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + days));
  const yy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Adds `days` from today (or `baseDateStr`) and returns the `23:59:59` WIB ISO timestamp.
 */
export function addDaysWibIso(days: number, baseDateStr?: string | null): string {
  return endOfDayWibFromDateStr(addDaysWibDateStr(days, baseDateStr));
}
