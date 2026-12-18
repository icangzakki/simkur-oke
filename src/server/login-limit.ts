import { db } from "./db";

const JENDELA_MENIT = 15;
const MAKS_GAGAL_PER_EMAIL = 5;
const MAKS_GAGAL_PER_IP = 20;
const RETENSI_HARI = 7;
// Pembersihan dijalankan oportunistik (±5% percobaan) agar tabel tidak membengkak tanpa cron tambahan.
const PELUANG_BERSIH = 0.05;

export async function terkunci(email: string, ip: string) {
  const sejak = new Date(Date.now() - JENDELA_MENIT * 60_000);
  const [gagalEmail, gagalIp] = await Promise.all([
    db.percobaanLogin.count({ where: { email, berhasil: false, waktu: { gte: sejak } } }),
    db.percobaanLogin.count({ where: { ip, berhasil: false, waktu: { gte: sejak } } }),
  ]);
  return gagalEmail >= MAKS_GAGAL_PER_EMAIL || gagalIp >= MAKS_GAGAL_PER_IP;
}

export async function catatPercobaan(email: string, ip: string, berhasil: boolean) {
  await db.percobaanLogin.create({ data: { email, ip, berhasil } });
  if (berhasil) {
    // Reset hitungan gagal untuk email ini setelah login sukses.
    await db.percobaanLogin.deleteMany({ where: { email, berhasil: false } });
  }
  if (Math.random() < PELUANG_BERSIH) {
    const batas = new Date(Date.now() - RETENSI_HARI * 24 * 3600_000);
    await db.percobaanLogin.deleteMany({ where: { waktu: { lt: batas } } }).catch(() => {});
  }
}
