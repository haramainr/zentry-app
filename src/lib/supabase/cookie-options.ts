/**
 * Mengubah cookie auth menjadi browser session cookie (menghapus maxAge & expires)
 * sehingga otomatis terhapus saat browser ditutup, sambil tetap mempertahankan
 * opsi penghapusan cookie (maxAge <= 0 atau value kosong) saat logout/cleanup.
 */
export function toSessionCookieOptions<
  T extends { maxAge?: number; expires?: Date | string }
>(value: string, options?: T): T | undefined {
  if (!options) return undefined;
  if (!value || (typeof options.maxAge === "number" && options.maxAge <= 0)) {
    return options;
  }
  const { maxAge: _maxAge, expires: _expires, ...sessionOptions } = options;
  return sessionOptions as T;
}
