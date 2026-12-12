import type { KategoriBerhalangan } from "@prisma/client";
import { db } from "@/server/db";
import { getSemesterAktif } from "@/server/cache";
import { bulanIniWita, dateKeYmd, formatTanggalSingkat, rentangBulan, ymdKeDate } from "@/lib/wita";
import { namaSemester, persen } from "@/modules/perangkat-ajar/dashboard";
import { bolehLihatSensitifBerhalangan } from "@/modules/jurnal/berhalangan";
import { bolehLihatJurnal } from "@/modules/jurnal/jurnal";
import { hitungRekapJurnal } from "@/modules/jurnal/rekap";
import { LABEL_KATEGORI_BERHALANGAN, LABEL_KATEGORI_KENDALA } from "@/modules/jurnal/status";
import { buatLembarTabel } from "../excel";
import { bungkusHtmlCetak, esc } from "../template-html";
import { kunciCakupanFilter, type DefinisiLaporan, type FilterUmum } from "../tipe";

const RE_BULAN = /^\d{4}-(0[1-9]|1[0-2])$/;
const NAMA_BULAN = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

async function muatSemester(semesterId?: number | null) {
  const s = semesterId
    ? await db.semester.findUnique({ where: { id: semesterId }, include: { tahunAjaran: true } })
    : await getSemesterAktif();
  if (!s) throw new Error("Semester tidak ditemukan atau belum ada semester aktif.");
  return s;
}

function hitungPeriode(
  semester: { id: number; jenis: string; tahunAjaran: { nama: string }; mulai: Date | null; selesai: Date | null },
  bulan?: string | null,
  wajibBulan = false,
): { mulai: string; selesai: string; labelPeriode: string; kunciPeriode: string } {
  const bulanBersih = bulan?.trim() || (wajibBulan ? bulanIniWita() : "");
  if (bulanBersih) {
    if (!RE_BULAN.test(bulanBersih)) {
      throw new Error("Format bulan tidak valid. Gunakan format YYYY-MM (misalnya 2026-12).");
    }
    const { awal, akhir } = rentangBulan(bulanBersih);
    const [th, bl] = bulanBersih.split("-").map(Number);
    return {
      mulai: awal,
      selesai: akhir,
      labelPeriode: `Bulan ${NAMA_BULAN[bl]} ${th}`,
      kunciPeriode: `bln=${bulanBersih}`,
    };
  }
  if (semester.mulai && semester.selesai) {
    return {
      mulai: dateKeYmd(semester.mulai),
      selesai: dateKeYmd(semester.selesai),
      labelPeriode: `Semester ${namaSemester(semester)}`,
      kunciPeriode: `sem=${semester.id}`,
    };
  }
  const bln = bulanIniWita();
  const { awal, akhir } = rentangBulan(bln);
  const [th, bl] = bln.split("-").map(Number);
  return {
    mulai: awal,
    selesai: akhir,
    labelPeriode: `Bulan ${NAMA_BULAN[bl]} ${th}`,
    kunciPeriode: `bln=${bln}`,
  };
}

async function cekGuruDalamJurusan(guruId: string, jurusanIds: number[], semesterId: number) {
  const guru = await db.guru.findUnique({
    where: { penggunaId: guruId },
    select: {
      jurusanIndukId: true,
      pengampu: { where: { semesterId }, select: { rombel: { select: { jurusanId: true } } } },
    },
  });
  if (!guru) throw new Error("Data guru tidak ditemukan.");
  const cocok =
    (guru.jurusanIndukId !== null && jurusanIds.includes(guru.jurusanIndukId)) ||
    guru.pengampu.some((p) => jurusanIds.includes(p.rombel.jurusanId));
  if (!cocok) {
    throw new Error("Guru tersebut tidak berada dalam cakupan jurusan Anda.");
  }
}

async function namaJurusanLabel(jurusanIds: number[] | undefined, modeCakupan: "SEKOLAH" | "JURUSAN" | "GURU", namaPengguna: string) {
  if (modeCakupan === "GURU") return namaPengguna;
  if (!jurusanIds || jurusanIds.length === 0) return "Semua Jurusan";
  if (jurusanIds.length === 1) {
    return (await db.jurusan.findUnique({ where: { id: jurusanIds[0] }, select: { nama: true } }))?.nama ?? "Jurusan";
  }
  return "Jurusan Anda";
}

// ───────── LAPORAN 7: Rekap Kepatuhan Pengisian Jurnal Mengajar ─────────
type BarisLap7 = {
  guruNama: string;
  jurusanKode: string;
  terjadwal: number;
  terlaksana: number;
  tidakTerlaksana: number;
  berhalanganJam: number;
  belumDiisi: number;
  terlambat: number;
  persenPatuh: number;
};
type DataLap7 = {
  hariEfektif: number;
  totalTerjadwal: number;
  totalTerlaksana: number;
  totalBelumDiisi: number;
  totalTerlambat: number;
  baris: BarisLap7[];
};

export const laporanJurKepatuhan: DefinisiLaporan<DataLap7> = {
  kode: "JUR_KEPATUHAN",
  nomorUrutKatalog: 7,
  modul: "JURNAL",
  nama: "Rekap Kepatuhan Pengisian Jurnal Mengajar",
  deskripsi: "Kepatuhan pengisian jurnal per guru berdasarkan jam mengajar pada hari efektif (hari libur & tanpa KBM otomatis dikecualikan).",
  orientasiDefault: "LANDSCAPE",
  formatDidukung: ["PDF", "XLSX"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"],
  bisaTerbit: true,
  parameterAktif: ["semester", "bulan", "jurusan", "guru"],
  async ambilData(pengguna, filter) {
    const c = kunciCakupanFilter(pengguna, filter);
    const semester = await muatSemester(filter.semesterId);
    if (c.modeCakupan === "JURUSAN" && c.guruId && c.jurusanIds) {
      await cekGuruDalamJurusan(c.guruId, c.jurusanIds, semester.id);
    }
    const periode = hitungPeriode(semester, filter.bulan, false);
    const rekap = await hitungRekapJurnal({
      semesterId: semester.id,
      mulai: periode.mulai,
      selesai: periode.selesai,
      jurusanIds: c.jurusanIds,
      guruId: c.guruId,
    });

    const baris: BarisLap7[] = rekap.perGuru.map((g) => {
      const wajibIsi = Math.max(0, g.terjadwal - g.berhalanganJam);
      const diisi = g.terlaksana + g.tidakTerlaksana;
      return {
        guruNama: g.nama,
        jurusanKode: g.jurusanKode ?? "-",
        terjadwal: g.terjadwal,
        terlaksana: g.terlaksana,
        tidakTerlaksana: g.tidakTerlaksana,
        berhalanganJam: g.berhalanganJam,
        belumDiisi: g.belumDiisi,
        terlambat: g.terlambat,
        persenPatuh: wajibIsi === 0 ? 100 : Math.round(persen(diisi, wajibIsi)),
      };
    });

    const jurSingle = c.jurusanIds?.length === 1 ? c.jurusanIds[0] : null;
    const labelCakupan = await namaJurusanLabel(c.jurusanIds, c.modeCakupan, pengguna.nama);

    return {
      judul: "REKAP KEPATUHAN PENGISIAN JURNAL MENGAJAR",
      subjudul: `${periode.labelPeriode} · ${labelCakupan} · ${rekap.hariEfektif} Hari Efektif`,
      data: {
        hariEfektif: rekap.hariEfektif,
        totalTerjadwal: rekap.totalTerjadwal,
        totalTerlaksana: rekap.terlaksana,
        totalBelumDiisi: rekap.belumDiisi,
        totalTerlambat: rekap.terlambat,
        baris,
      },
      grupKunci: `JUR_KEPATUHAN|sem=${semester.id}|${periode.kunciPeriode}|jur=${jurSingle ?? "all"}|guru=${c.guruId ?? "all"}`,
      cakupanJurusanId: jurSingle,
      cakupanGuruId: c.guruId ?? null,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const d = h.data;
    const isiBody = `
      <div class="ringkasan-grid">
        <div class="kotak-stat"><div class="angka">${d.hariEfektif}</div><div class="lbl">Hari Efektif</div></div>
        <div class="kotak-stat"><div class="angka">${d.totalTerjadwal}</div><div class="lbl">Total Jam Terjadwal</div></div>
        <div class="kotak-stat"><div class="angka">${d.totalBelumDiisi}</div><div class="lbl">Jurnal Belum Diisi</div></div>
        <div class="kotak-stat"><div class="angka">${d.totalTerlambat}</div><div class="lbl">Diisi Terlambat</div></div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width:28px">No</th>
            <th>Nama Guru</th>
            <th style="width:60px">Jurusan</th>
            <th class="num">Terjadwal</th>
            <th class="num">Terlaksana</th>
            <th class="num">Tidak KBM</th>
            <th class="num">Berhalangan</th>
            <th class="num">Belum Diisi</th>
            <th class="num">Terlambat</th>
            <th class="num">% Patuh</th>
          </tr>
        </thead>
        <tbody>
          ${d.baris.length === 0 ? `<tr><td colspan="10" class="ctr">Tidak ada data jam mengajar efektif pada periode ini.</td></tr>` : d.baris.map((b, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td><b>${esc(b.guruNama)}</b></td>
              <td class="ctr">${esc(b.jurusanKode)}</td>
              <td class="num">${b.terjadwal}</td>
              <td class="num">${b.terlaksana}</td>
              <td class="num">${b.tidakTerlaksana}</td>
              <td class="num">${b.berhalanganJam}</td>
              <td class="num">${b.belumDiisi > 0 ? `<span class="lencana lencana-err">${b.belumDiisi}</span>` : "0"}</td>
              <td class="num">${b.terlambat > 0 ? `<span class="lencana lencana-warn">${b.terlambat}</span>` : "0"}</td>
              <td class="num"><b>${b.persenPatuh}%</b></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
      <p class="catatan-kecil">Perhitungan hanya mencakup hari efektif belajar sesuai kalender akademik (hari libur dan tanpa KBM dikecualikan).</p>
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
  isiWorkbook(wb, h) {
    buatLembarTabel(wb, {
      namaSheet: "Kepatuhan Jurnal",
      judul: h.judul,
      subjudul: h.subjudul,
      kolom: [
        { header: "No", width: 6 }, { header: "Nama Guru", width: 28 }, { header: "Jurusan", width: 12 },
        { header: "Terjadwal", width: 12 }, { header: "Terlaksana", width: 12 }, { header: "Tidak KBM", width: 12 },
        { header: "Berhalangan", width: 14 }, { header: "Belum Diisi", width: 13 }, { header: "Terlambat", width: 12 },
        { header: "Kepatuhan (%)", width: 15, numFmt: "0%" },
      ],
      baris: h.data.baris.map((b, i) => [
        i + 1, b.guruNama, b.jurusanKode, b.terjadwal, b.terlaksana, b.tidakTerlaksana,
        b.berhalanganJam, b.belumDiisi, b.terlambat, b.persenPatuh / 100,
      ]),
    });
  },
};

// ───────── LAPORAN 8: Rekap Jam Pengganti per Guru per Bulan ─────────
type BarisLap8 = { guruNama: string; jurusanKode: string; jamPengganti: number; terlaksana: number; tidakTerlaksana: number };
type DataLap8 = { totalJamPengganti: number; baris: BarisLap8[] };

export const laporanJurPengganti: DefinisiLaporan<DataLap8> = {
  kode: "JUR_PENGGANTI",
  nomorUrutKatalog: 8,
  modul: "JURNAL",
  nama: "Rekap Jam Guru Pengganti per Bulan",
  deskripsi: "Total jam mengajar sebagai guru pengganti per guru dalam periode bulanan/semester untuk pemerataan beban tugas.",
  orientasiDefault: "PORTRAIT",
  formatDidukung: ["PDF", "XLSX"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"],
  bisaTerbit: true,
  parameterAktif: ["semester", "bulan", "jurusan", "guru"],
  async ambilData(pengguna, filter) {
    const c = kunciCakupanFilter(pengguna, filter);
    const semester = await muatSemester(filter.semesterId);
    if (c.modeCakupan === "JURUSAN" && c.guruId && c.jurusanIds) {
      await cekGuruDalamJurusan(c.guruId, c.jurusanIds, semester.id);
    }
    const periode = hitungPeriode(semester, filter.bulan, true);

    const jurnalPengganti = await db.jurnal.findMany({
      where: {
        sebagaiPengganti: true,
        status: "TERKIRIM",
        tanggal: { gte: ymdKeDate(periode.mulai), lte: ymdKeDate(periode.selesai) },
        ...(c.guruId ? { guruPengisiId: c.guruId } : {}),
        ...(c.jurusanIds ? { jadwalSlot: { rombel: { jurusanId: { in: c.jurusanIds } } } } : {}),
      },
      include: {
        guruPengisi: {
          include: { pengguna: { select: { nama: true } }, jurusanInduk: { select: { kode: true } } },
        },
      },
    });

    const peta = new Map<string, BarisLap8>();
    for (const j of jurnalPengganti) {
      const row = peta.get(j.guruPengisiId) ?? {
        guruNama: j.guruPengisi.pengguna.nama,
        jurusanKode: j.guruPengisi.jurusanInduk?.kode ?? "-",
        jamPengganti: 0,
        terlaksana: 0,
        tidakTerlaksana: 0,
      };
      row.jamPengganti++;
      if (j.terlaksana) row.terlaksana++;
      else row.tidakTerlaksana++;
      peta.set(j.guruPengisiId, row);
    }

    const baris = [...peta.values()].sort((a, b) => b.jamPengganti - a.jamPengganti || a.guruNama.localeCompare(b.guruNama));
    const jurSingle = c.jurusanIds?.length === 1 ? c.jurusanIds[0] : null;
    const labelCakupan = await namaJurusanLabel(c.jurusanIds, c.modeCakupan, pengguna.nama);

    return {
      judul: "REKAP JAM GURU PENGGANTI",
      subjudul: `${periode.labelPeriode} · ${labelCakupan}`,
      data: { totalJamPengganti: jurnalPengganti.length, baris },
      grupKunci: `JUR_PENGGANTI|sem=${semester.id}|${periode.kunciPeriode}|jur=${jurSingle ?? "all"}|guru=${c.guruId ?? "all"}`,
      cakupanJurusanId: jurSingle,
      cakupanGuruId: c.guruId ?? null,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const { totalJamPengganti, baris } = h.data;
    const isiBody = `
      <div class="ringkasan-grid" style="grid-template-columns:repeat(2,1fr)">
        <div class="kotak-stat"><div class="angka">${baris.length}</div><div class="lbl">Guru Bertugas Pengganti</div></div>
        <div class="kotak-stat"><div class="angka">${totalJamPengganti}</div><div class="lbl">Total Jam Pengganti</div></div>
      </div>
      <table>
        <thead>
          <tr><th style="width:32px">No</th><th>Nama Guru Pengganti</th><th style="width:72px">Jurusan</th><th class="num">Total Jam</th><th class="num">KBM Terlaksana</th><th class="num">Tidak Terlaksana</th></tr>
        </thead>
        <tbody>
          ${baris.length === 0 ? `<tr><td colspan="6" class="ctr">Tidak ada catatan jam guru pengganti pada periode ini.</td></tr>` : baris.map((b, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td><b>${esc(b.guruNama)}</b></td>
              <td class="ctr">${esc(b.jurusanKode)}</td>
              <td class="num"><b>${b.jamPengganti}</b></td>
              <td class="num">${b.terlaksana}</td>
              <td class="num">${b.tidakTerlaksana}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
  isiWorkbook(wb, h) {
    buatLembarTabel(wb, {
      namaSheet: "Jam Pengganti",
      judul: h.judul,
      subjudul: h.subjudul,
      kolom: [
        { header: "No", width: 6 }, { header: "Nama Guru Pengganti", width: 30 }, { header: "Jurusan", width: 14 },
        { header: "Total Jam Pengganti", width: 20 }, { header: "KBM Terlaksana", width: 16 }, { header: "Tidak Terlaksana", width: 16 },
      ],
      baris: h.data.baris.map((b, i) => [i + 1, b.guruNama, b.jurusanKode, b.jamPengganti, b.terlaksana, b.tidakTerlaksana]),
    });
  },
};

// ───────── LAPORAN 9: Rekap Ketidakhadiran Guru per Bulan (PRIVASI KETAT!) ─────────
type BarisLap9 = {
  tanggalMulai: string;
  tanggalSelesai: string;
  guruNama: string;
  jurusanKode: string;
  kategori: string;
  jumlahJam: number;
  tergantikan: number;
  tanpaPengganti: number;
  mendadak: boolean;
  /** HANYA terisi bila pembuat adalah Waka, Kepsek, atau pemilik sendiri; null untuk Kajur! */
  uraian: string | null;
};
type DataLap9 = {
  tampilkanUraian: boolean;
  ringkasanKategori: Record<KategoriBerhalangan, number>;
  baris: BarisLap9[];
};

export const laporanJurAbsensi: DefinisiLaporan<DataLap9> = {
  kode: "JUR_ABSENSI",
  nomorUrutKatalog: 9,
  modul: "JURNAL",
  nama: "Rekap Ketidakhadiran Guru per Bulan",
  deskripsi: "Daftar ketidakhadiran guru beserta kategori dan penanganan jam kelas. Detail uraian alasan hanya tampil untuk Guru bersangkutan, Waka, dan Kepsek.",
  orientasiDefault: "LANDSCAPE",
  formatDidukung: ["PDF", "XLSX"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"],
  bisaTerbit: true,
  parameterAktif: ["semester", "bulan", "jurusan", "guru"],
  async ambilData(pengguna, filter) {
    const c = kunciCakupanFilter(pengguna, filter);
    const semester = await muatSemester(filter.semesterId);
    if (c.modeCakupan === "JURUSAN" && c.guruId && c.jurusanIds) {
      await cekGuruDalamJurusan(c.guruId, c.jurusanIds, semester.id);
    }
    const periode = hitungPeriode(semester, filter.bulan, true);

    // ATURAN PRIVASI KERAS: hanya Waka, Kepsek, atau Guru (dirinya sendiri) yang boleh membaca uraian.
    const tampilkanUraian =
      pengguna.peran.includes("WAKA_KURIKULUM") ||
      pengguna.peran.includes("KEPSEK") ||
      (c.modeCakupan === "GURU" && c.guruId === pengguna.id);

    const rows = await db.berhalangan.findMany({
      where: {
        tanggalMulai: { lte: ymdKeDate(periode.selesai) },
        tanggalSelesai: { gte: ymdKeDate(periode.mulai) },
        ...(c.guruId ? { guruId: c.guruId } : {}),
        ...(c.jurusanIds
          ? {
              OR: [
                { guru: { jurusanIndukId: { in: c.jurusanIds } } },
                { jam: { some: { jadwalSlot: { rombel: { jurusanId: { in: c.jurusanIds } } } } } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        guruId: true,
        tanggalMulai: true,
        tanggalSelesai: true,
        kategori: true,
        mendadak: true,
        // Jangan pernah mengambil kolom uraian bila tidak berwenang
        ...(tampilkanUraian ? { uraian: true } : {}),
        guru: { select: { pengguna: { select: { nama: true } }, jurusanInduk: { select: { kode: true } } } },
        jam: {
          where: {
            status: { not: "DIBATALKAN" },
            tanggal: { gte: ymdKeDate(periode.mulai), lte: ymdKeDate(periode.selesai) },
            ...(c.jurusanIds ? { jadwalSlot: { rombel: { jurusanId: { in: c.jurusanIds } } } } : {}),
          },
          select: { status: true },
        },
      },
      orderBy: [{ tanggalMulai: "asc" }, { id: "asc" }],
    });

    const ringkasanKategori: Record<KategoriBerhalangan, number> = { SAKIT: 0, IZIN: 0, DINAS: 0, LAINNYA: 0 };
    const baris: BarisLap9[] = [];

    for (const r of rows) {
      if (r.jam.length === 0) continue;
      ringkasanKategori[r.kategori]++;
      const tergantikan = r.jam.filter((j) => j.status === "TERLAKSANA" || j.status === "PENGGANTI_KONFIRMASI").length;
      const tanpaPengganti = r.jam.filter((j) => j.status === "TANPA_PENGGANTI" || j.status === "MENUNGGU_PENGGANTI" || j.status === "DILAPORKAN").length;
      const izinRow = tampilkanUraian && bolehLihatSensitifBerhalangan(pengguna, r.guruId);
      const uraianRaw = "uraian" in r ? (r as { uraian: string | null }).uraian : null;
      baris.push({
        tanggalMulai: formatTanggalSingkat(dateKeYmd(r.tanggalMulai)),
        tanggalSelesai: formatTanggalSingkat(dateKeYmd(r.tanggalSelesai)),
        guruNama: r.guru.pengguna.nama,
        jurusanKode: r.guru.jurusanInduk?.kode ?? "-",
        kategori: LABEL_KATEGORI_BERHALANGAN[r.kategori],
        jumlahJam: r.jam.length,
        tergantikan,
        tanpaPengganti,
        mendadak: r.mendadak,
        uraian: izinRow ? (uraianRaw ?? "-") : null,
      });
    }

    const jurSingle = c.jurusanIds?.length === 1 ? c.jurusanIds[0] : null;
    const labelCakupan = await namaJurusanLabel(c.jurusanIds, c.modeCakupan, pengguna.nama);

    return {
      judul: "REKAP KETIDAKHADIRAN GURU",
      subjudul: `${periode.labelPeriode} · ${labelCakupan}`,
      data: { tampilkanUraian, ringkasanKategori, baris },
      grupKunci: `JUR_ABSENSI|sem=${semester.id}|${periode.kunciPeriode}|jur=${jurSingle ?? "all"}|guru=${c.guruId ?? "all"}|sens=${tampilkanUraian ? 1 : 0}`,
      cakupanJurusanId: jurSingle,
      cakupanGuruId: c.guruId ?? null,
      memuatUraianSensitif: tampilkanUraian,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const d = h.data;
    const isiBody = `
      <div class="ringkasan-grid">
        <div class="kotak-stat"><div class="angka">${d.ringkasanKategori.SAKIT}</div><div class="lbl">Sakit</div></div>
        <div class="kotak-stat"><div class="angka">${d.ringkasanKategori.IZIN}</div><div class="lbl">Izin</div></div>
        <div class="kotak-stat"><div class="angka">${d.ringkasanKategori.DINAS}</div><div class="lbl">Tugas Dinas</div></div>
        <div class="kotak-stat"><div class="angka">${d.ringkasanKategori.LAINNYA}</div><div class="lbl">Lainnya</div></div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width:28px">No</th>
            <th>Tanggal</th>
            <th>Nama Guru</th>
            <th style="width:58px">Jurusan</th>
            <th>Kategori</th>
            <th class="num">Jam</th>
            <th class="num">Ada Pengganti</th>
            <th class="num">Tanpa Pengganti</th>
            ${d.tampilkanUraian ? `<th>Uraian Alasan (Terbatas)</th>` : ""}
          </tr>
        </thead>
        <tbody>
          ${d.baris.length === 0 ? `<tr><td colspan="${d.tampilkanUraian ? 9 : 8}" class="ctr">Tidak ada catatan ketidakhadiran guru pada periode ini.</td></tr>` : d.baris.map((b, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td>${esc(b.tanggalMulai)}${b.tanggalSelesai !== b.tanggalMulai ? ` s.d. ${esc(b.tanggalSelesai)}` : ""}${b.mendadak ? ` <span class="lencana lencana-warn">Mendadak</span>` : ""}</td>
              <td><b>${esc(b.guruNama)}</b></td>
              <td class="ctr">${esc(b.jurusanKode)}</td>
              <td class="ctr">${esc(b.kategori)}</td>
              <td class="num">${b.jumlahJam}</td>
              <td class="num">${b.tergantikan}</td>
              <td class="num">${b.tanpaPengganti}</td>
              ${d.tampilkanUraian ? `<td>${esc(b.uraian ?? "-")}</td>` : ""}
            </tr>
          `).join("")}
        </tbody>
      </table>
      ${!d.tampilkanUraian ? `<p class="catatan-kecil">Catatan privasi: detail uraian alasan ketidakhadiran hanya ditampilkan untuk Guru bersangkutan, Waka Kurikulum, dan Kepala Sekolah.</p>` : ""}
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
  isiWorkbook(wb, h) {
    const d = h.data;
    const kolom = [
      { header: "No", width: 6 },
      { header: "Tanggal Mulai", width: 16 },
      { header: "Tanggal Selesai", width: 16 },
      { header: "Nama Guru", width: 26 },
      { header: "Jurusan", width: 12 },
      { header: "Kategori", width: 14 },
      { header: "Jam Terdampak", width: 14 },
      { header: "Ada Pengganti", width: 14 },
      { header: "Tanpa Pengganti", width: 16 },
      { header: "Mendadak", width: 12 },
      ...(d.tampilkanUraian ? [{ header: "Uraian Alasan", width: 36 }] : []),
    ];
    buatLembarTabel(wb, {
      namaSheet: "Ketidakhadiran Guru",
      judul: h.judul,
      subjudul: h.subjudul,
      kolom,
      baris: d.baris.map((b, i) => [
        i + 1, b.tanggalMulai, b.tanggalSelesai, b.guruNama, b.jurusanKode, b.kategori,
        b.jumlahJam, b.tergantikan, b.tanpaPengganti, b.mendadak,
        ...(d.tampilkanUraian ? [b.uraian ?? "-"] : []),
      ]),
    });
  },
};

// ───────── LAPORAN 10: Jurnal Mengajar per Guru per Periode (Format Buku Jurnal) ─────────
type BarisLap10 = {
  tanggal: string;
  jamKe: string;
  guruPengisi: string;
  mapelRombel: string;
  statusKbm: string;
  materiRingkasan: string;
  hadir: number;
  sakit: number;
  izin: number;
  alfa: number;
  kendala: string;
  penanda: string;
};
type DataLap10 = { guruJudul: string; baris: BarisLap10[] };

export const laporanJurBuku: DefinisiLaporan<DataLap10> = {
  kode: "JUR_BUKU",
  nomorUrutKatalog: 10,
  modul: "JURNAL",
  nama: "Buku Jurnal Mengajar per Guru",
  deskripsi: "Format buku jurnal harian per pertemuan: tanggal, jam, kelas, materi, ringkasan kegiatan, kehadiran siswa, dan catatan kendala.",
  orientasiDefault: "LANDSCAPE",
  formatDidukung: ["PDF", "XLSX"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"],
  bisaTerbit: true,
  parameterAktif: ["semester", "bulan", "jurusan", "guru"],
  async ambilData(pengguna, filter) {
    const c = kunciCakupanFilter(pengguna, filter);
    const semester = await muatSemester(filter.semesterId);
    if (c.modeCakupan === "JURUSAN" && c.guruId && c.jurusanIds) {
      await cekGuruDalamJurusan(c.guruId, c.jurusanIds, semester.id);
    }
    const periode = hitungPeriode(semester, filter.bulan, false);

    const rows = await db.jurnal.findMany({
      where: {
        status: "TERKIRIM",
        tanggal: { gte: ymdKeDate(periode.mulai), lte: ymdKeDate(periode.selesai) },
        ...(c.guruId ? { guruPengisiId: c.guruId } : {}),
        ...(c.jurusanIds ? { jadwalSlot: { rombel: { jurusanId: { in: c.jurusanIds } } } } : {}),
      },
      include: {
        guruPengisi: { include: { pengguna: { select: { nama: true } } } },
        jadwalSlot: { include: { mapel: true, rombel: { include: { jurusan: true } } } },
        kewajiban: { include: { dokumenWajib: { include: { jenisDokumen: true } } } },
      },
      orderBy: [{ tanggal: "asc" }, { jadwalSlot: { jamKe: "asc" } }],
    });

    const aman = rows.filter((r) =>
      bolehLihatJurnal(pengguna, {
        guruPengisiId: r.guruPengisiId,
        guruTerjadwalId: r.guruTerjadwalId,
        jurusanId: r.jadwalSlot.rombel.jurusanId,
      }),
    );

    const baris: BarisLap10[] = aman.map((r) => {
      const tag: string[] = [];
      if (r.sebagaiPengganti) tag.push("Pengganti");
      if (r.terlambat) tag.push("Terlambat");
      if (r.kewajiban) tag.push(`Ref: ${r.kewajiban.dokumenWajib.jenisDokumen.kode}`);

      const materiRingkasan = r.terlaksana
        ? `${r.materi ?? "-"}${r.ringkasan ? ` — ${r.ringkasan}` : ""}`
        : `[${r.kategoriTidakTerlaksana ? LABEL_KATEGORI_KENDALA[r.kategoriTidakTerlaksana] : "Tidak Terlaksana"}] ${r.alasanTidakTerlaksana ?? "-"}`;

      return {
        tanggal: formatTanggalSingkat(dateKeYmd(r.tanggal)),
        jamKe: `Jam ${r.jadwalSlot.jamKe} (${r.jadwalSlot.jamMulai}-${r.jadwalSlot.jamSelesai})`,
        guruPengisi: r.guruPengisi.pengguna.nama,
        mapelRombel: `${r.jadwalSlot.mapel.nama} · ${r.jadwalSlot.rombel.nama}`,
        statusKbm: r.terlaksana ? "Terlaksana" : "Tidak Terlaksana",
        materiRingkasan,
        hadir: r.hadir,
        sakit: r.sakit,
        izin: r.izin,
        alfa: r.alfa,
        kendala: [r.kendala, r.namaTidakHadir ? `Tidak hadir: ${r.namaTidakHadir}` : null].filter(Boolean).join(" | ") || "-",
        penanda: tag.join(", ") || "-",
      };
    });

    const guruNama = c.guruId
      ? (await db.pengguna.findUnique({ where: { id: c.guruId }, select: { nama: true } }))?.nama ?? pengguna.nama
      : await namaJurusanLabel(c.jurusanIds, c.modeCakupan, pengguna.nama);

    const jurSingle = c.jurusanIds?.length === 1 ? c.jurusanIds[0] : null;
    return {
      judul: "BUKU JURNAL MENGAJAR GURU",
      subjudul: `${periode.labelPeriode} · ${guruNama} · ${baris.length} Pertemuan`,
      data: { guruJudul: guruNama, baris },
      grupKunci: `JUR_BUKU|sem=${semester.id}|${periode.kunciPeriode}|jur=${jurSingle ?? "all"}|guru=${c.guruId ?? "all"}`,
      cakupanJurusanId: jurSingle,
      cakupanGuruId: c.guruId ?? null,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const { baris } = h.data;
    const isiBody = `
      <table>
        <thead>
          <tr>
            <th style="width:26px">No</th>
            <th style="width:92px">Tanggal &amp; Jam</th>
            <th style="width:120px">Guru &amp; Kelas</th>
            <th>Materi / Ringkasan Kegiatan</th>
            <th style="width:76px">H/S/I/A</th>
            <th style="width:120px">Kendala &amp; Catatan</th>
          </tr>
        </thead>
        <tbody>
          ${baris.length === 0 ? `<tr><td colspan="6" class="ctr">Belum ada jurnal terkirim pada periode ini.</td></tr>` : baris.map((b, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td><b>${esc(b.tanggal)}</b><div class="catatan-kecil">${esc(b.jamKe)}</div></td>
              <td><b>${esc(b.guruPengisi)}</b><div class="catatan-kecil">${esc(b.mapelRombel)}</div></td>
              <td>
                ${b.statusKbm === "Tidak Terlaksana" ? `<span class="lencana lencana-err">Tidak KBM</span> ` : ""}
                ${esc(b.materiRingkasan)}
                ${b.penanda !== "-" ? `<div class="catatan-kecil">${esc(b.penanda)}</div>` : ""}
              </td>
              <td class="ctr">${b.hadir}/${b.sakit}/${b.izin}/${b.alfa}</td>
              <td>${esc(b.kendala)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
      <p class="catatan-kecil">Kolom H/S/I/A menunjukkan jumlah siswa Hadir / Sakit / Izin / Alfa.</p>
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
  isiWorkbook(wb, h) {
    buatLembarTabel(wb, {
      namaSheet: "Buku Jurnal",
      judul: h.judul,
      subjudul: h.subjudul,
      kolom: [
        { header: "No", width: 6 }, { header: "Tanggal", width: 15 }, { header: "Jam", width: 18 },
        { header: "Guru Pengisi", width: 24 }, { header: "Mapel & Rombel", width: 28 }, { header: "Status KBM", width: 15 },
        { header: "Materi & Ringkasan", width: 42 }, { header: "Hadir", width: 8 }, { header: "Sakit", width: 8 },
        { header: "Izin", width: 8 }, { header: "Alfa", width: 8 }, { header: "Kendala & Catatan", width: 26 }, { header: "Penanda", width: 18 },
      ],
      baris: h.data.baris.map((b, i) => [
        i + 1, b.tanggal, b.jamKe, b.guruPengisi, b.mapelRombel, b.statusKbm,
        b.materiRingkasan, b.hadir, b.sakit, b.izin, b.alfa, b.kendala, b.penanda,
      ]),
    });
  },
};
