/**
 * IP klien yang dipakai untuk pembatasan login dan jejak audit.
 *
 * Header `X-Forwarded-For` dapat dipalsukan klien (elemen PERTAMA berasal dari klien).
 * Urutan kepercayaan:
 * 1. `X-Real-IP` yang DITIMPA oleh Caddy (`header_up X-Real-IP {remote_host}`).
 * 2. Elemen TERAKHIR `X-Forwarded-For` (ditambahkan oleh proxy terdekat, bukan klien).
 */
export function ambilIpKlien(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const daftar = xff.split(",").map((s) => s.trim()).filter(Boolean);
    const terakhir = daftar[daftar.length - 1];
    if (terakhir) return terakhir.slice(0, 64);
  }
  return null;
}
