import { db } from "@/server/db";
import { getSemesterAktif } from "@/server/cache";
import { bulanIniWita, dateKeYmd, rentangBulan } from "@/lib/wita";
import { ambilBaris, namaSemester, persen, rekapPer } from "@/modules/perangkat-ajar/dashboard";
import { rtlTerlambat } from "@/modules/supervisi/status";
import { hitungRekapJurnal } from "@/modules/jurnal/rekap";
import { bungkusHtmlCetak, esc } from "../template-html";
import { type DefinisiLaporan } from "../tipe";

const RE_BULAN = /^\d{4}-(0[1-9]|1[0-2])$/;
const NAMA_BULAN = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

type DataLap11 = {
  pa: {
    totalWajib: number;
    terkumpul: number;
    disahkan: number;
    belumAtauRevisi: number;
    perJurusan: { nama: string; total: number; terkumpul: number; disahkan: number; persenTerkumpul: number }[];
  };
  sup: {
    totalSesi: number;
    terlaksana: number;
    belum: number;
    rtlAktif: number;
    rtlLewat: number;
    daftarKategori: string[];
    distribusiKategori: Record<string, number>;
    perJurusan: { nama: string; total: number; terlaksana: number; persenSelesai: number }[];
  };
  jur: {
    hariEfektif: number;
    totalTerjadwal: number;
    terlaksana: number;
    tidakTerlaksana: number;
    belumDiisi: number;
    terlambat: number;
    totalJamPengganti: number;
    kelasTanpaPengganti: number;
    tren: { SAKIT: number; IZIN: number; DINAS: number; LAINNYA: number };
  };
};

// ───────── LAPORAN 11: Ringkasan Kurikulum Pimpinan (Kepsek & Waka) ─────────
export const laporanRingkasanKepsek: DefinisiLaporan<DataLap11> = {
  kode: "RINGKASAN_KEPSEK",
  nomorUrutKatalog: 11,
  modul: "PIMPINAN",
  nama: "Laporan Ringkasan Kurikulum Pimpinan",
  deskripsi: "Laporan eksekutif untuk Kepala Sekolah yang menggabungkan capaian Perangkat Ajar, Supervisi Pembelajaran (agregat), dan Jurnal Mengajar / Guru Pengganti.",
  orientasiDefault: "PORTRAIT",
  formatDidukung: ["PDF"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM"],
  bisaTerbit: true,
  parameterAktif: ["semester", "bulan"],
  async ambilData(pengguna, filter) {
    if (!pengguna.peran.includes("KEPSEK") && !pengguna.peran.includes("WAKA_KURIKULUM")) {
      throw new Error("Laporan Ringkasan Pimpinan hanya dapat dibuat oleh Kepala Sekolah atau Waka Kurikulum.");
    }

    const semester = filter.semesterId
      ? await db.semester.findUnique({ where: { id: filter.semesterId }, include: { tahunAjaran: true } })
      : await getSemesterAktif();
    if (!semester) throw new Error("Semester tidak ditemukan atau belum ada semester aktif.");

    let mulai: string;
    let selesai: string;
    let labelPeriode: string;
    let kunciPeriode: string;

    if (filter.bulan?.trim()) {
      const b = filter.bulan.trim();
      if (!RE_BULAN.test(b)) throw new Error("Format bulan tidak valid (YYYY-MM).");
      const r = rentangBulan(b);
      mulai = r.awal;
      selesai = r.akhir;
      const [th, bl] = b.split("-").map(Number);
      labelPeriode = `Bulan ${NAMA_BULAN[bl]} ${th} (Semester ${namaSemester(semester)})`;
      kunciPeriode = `bln=${b}`;
    } else if (semester.mulai && semester.selesai) {
      mulai = dateKeYmd(semester.mulai);
      selesai = dateKeYmd(semester.selesai);
      labelPeriode = `Semester ${namaSemester(semester)}`;
      kunciPeriode = `sem=${semester.id}`;
    } else {
      const bln = bulanIniWita();
      const r = rentangBulan(bln);
      mulai = r.awal;
      selesai = r.akhir;
      labelPeriode = `Semester ${namaSemester(semester)}`;
      kunciPeriode = `sem=${semester.id}`;
    }

    const [barisPa, jurusanList, supervisiList, rtlList, rekapJur] = await Promise.all([
      ambilBaris({}, semester.id, null),
      db.jurusan.findMany({ orderBy: { nama: "asc" } }),
      db.supervisi.findMany({
        where: { semesterId: semester.id, status: { not: "DIBATALKAN" } },
        select: { jurusanId: true, status: true, hasil: { select: { kategori: true } } },
      }),
      db.supervisiRtl.findMany({
        where: { supervisi: { semesterId: semester.id, status: "TERKUNCI" } },
        select: { status: true, tenggat: true },
      }),
      hitungRekapJurnal({ semesterId: semester.id, mulai, selesai }),
    ]);

    // A. Perangkat Ajar
    const paJur = rekapPer(barisPa, (b) => [b.jurusanId, b.jurusanNama]).map((r) => ({
      nama: r.nama,
      total: r.total,
      terkumpul: r.terkumpul,
      disahkan: r.disahkan,
      persenTerkumpul: Math.round(persen(r.terkumpul, r.total)),
    }));
    const paTerkumpul = barisPa.filter((b) => b.status !== "BELUM" && b.status !== "REVISI").length;
    const paDisahkan = barisPa.filter((b) => b.status === "DISAHKAN").length;
    const paBelum = barisPa.filter((b) => b.status === "BELUM" || b.status === "REVISI").length;

    // B. Supervisi (agregat tanpa nama/skor guru)
    const supTerlaksana = supervisiList.filter((s) => s.status === "TERKUNCI");
    const supBelum = supervisiList.filter((s) => s.status === "DIJADWALKAN" || s.status === "DRAF").length;
    const katSet = new Set<string>(["Sangat Baik", "Baik", "Cukup", "Kurang"]);
    const distribusiKategori: Record<string, number> = { "Sangat Baik": 0, Baik: 0, Cukup: 0, Kurang: 0 };
    for (const s of supTerlaksana) {
      const k = s.hasil?.kategori ?? "Lainnya";
      katSet.add(k);
      distribusiKategori[k] = (distribusiKategori[k] ?? 0) + 1;
    }
    const supPerJur = jurusanList.map((j) => {
      const item = supervisiList.filter((s) => s.jurusanId === j.id);
      const selesaiJ = item.filter((s) => s.status === "TERKUNCI").length;
      return {
        nama: j.nama,
        total: item.length,
        terlaksana: selesaiJ,
        persenSelesai: Math.round(persen(selesaiJ, item.length)),
      };
    });
    const rtlAktif = rtlList.filter((r) => r.status !== "SELESAI").length;
    const rtlLewat = rtlList.filter((r) => rtlTerlambat(r.status, r.tenggat)).length;

    return {
      judul: "LAPORAN RINGKASAN KURIKULUM SEKOLAH",
      subjudul: labelPeriode,
      data: {
        pa: {
          totalWajib: barisPa.length,
          terkumpul: paTerkumpul,
          disahkan: paDisahkan,
          belumAtauRevisi: paBelum,
          perJurusan: paJur,
        },
        sup: {
          totalSesi: supervisiList.length,
          terlaksana: supTerlaksana.length,
          belum: supBelum,
          rtlAktif,
          rtlLewat,
          daftarKategori: [...katSet],
          distribusiKategori,
          perJurusan: supPerJur,
        },
        jur: {
          hariEfektif: rekapJur.hariEfektif,
          totalTerjadwal: rekapJur.totalTerjadwal,
          terlaksana: rekapJur.terlaksana,
          tidakTerlaksana: rekapJur.tidakTerlaksana,
          belumDiisi: rekapJur.belumDiisi,
          terlambat: rekapJur.terlambat,
          totalJamPengganti: rekapJur.totalJamPengganti,
          kelasTanpaPengganti: rekapJur.kelasTanpaPengganti,
          tren: rekapJur.trenKetidakhadiran,
        },
      },
      grupKunci: `RINGKASAN_KEPSEK|sem=${semester.id}|${kunciPeriode}`,
      cakupanJurusanId: null,
      cakupanGuruId: null,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const { pa, sup, jur } = h.data;
    const persenPa = Math.round(persen(pa.terkumpul, pa.totalWajib));
    const persenSup = Math.round(persen(sup.terlaksana, sup.totalSesi));
    const totalDiisiJur = jur.terlaksana + jur.tidakTerlaksana;
    const persenJur = Math.round(persen(totalDiisiJur, Math.max(1, totalDiisiJur + jur.belumDiisi)));

    const isiBody = `
      <div class="kartu-bagian">
        <h2>Ringkasan Eksekutif</h2>
        <div class="ringkasan-grid">
          <div class="kotak-stat"><div class="angka">${persenPa}%</div><div class="lbl">Kelengkapan Perangkat Ajar</div></div>
          <div class="kotak-stat"><div class="angka">${persenSup}%</div><div class="lbl">Keterlaksanaan Supervisi</div></div>
          <div class="kotak-stat"><div class="angka">${persenJur}%</div><div class="lbl">Kepatuhan Jurnal (${jur.hariEfektif} hr)</div></div>
          <div class="kotak-stat"><div class="angka">${jur.kelasTanpaPengganti}</div><div class="lbl">Jam Tanpa Pengganti</div></div>
        </div>
      </div>

      <div class="kartu-bagian">
        <h2>A. Perangkat Ajar (${pa.terkumpul}/${pa.totalWajib} terkumpul · ${pa.disahkan} disahkan · ${pa.belumAtauRevisi} tertunda)</h2>
        <table>
          <thead><tr><th style="width:28px">No</th><th>Jurusan</th><th class="num">Total Wajib</th><th class="num">Diajukan</th><th class="num">Disahkan</th><th class="num">% Lengkap</th></tr></thead>
          <tbody>
            ${pa.perJurusan.length === 0 ? `<tr><td colspan="6" class="ctr">Belum ada data perangkat ajar.</td></tr>` : pa.perJurusan.map((r, i) => `
              <tr>
                <td class="ctr">${i + 1}</td>
                <td>${esc(r.nama)}</td>
                <td class="num">${r.total}</td>
                <td class="num">${r.terkumpul}</td>
                <td class="num">${r.disahkan}</td>
                <td class="num"><b>${r.persenTerkumpul}%</b></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <div class="pindah-halaman"></div>

      <div class="kartu-bagian">
        <h2>B. Supervisi Pembelajaran (${sup.terlaksana}/${sup.totalSesi} terlaksana · ${sup.belum} belum · RTL aktif: ${sup.rtlAktif}, lewat tenggat: ${sup.rtlLewat})</h2>
        <table>
          <thead><tr><th style="width:28px">No</th><th>Jurusan</th><th class="num">Total Sesi</th><th class="num">Terlaksana</th><th class="num">% Selesai</th></tr></thead>
          <tbody>
            ${sup.perJurusan.map((r, i) => `
              <tr>
                <td class="ctr">${i + 1}</td>
                <td>${esc(r.nama)}</td>
                <td class="num">${r.total}</td>
                <td class="num">${r.terlaksana}</td>
                <td class="num"><b>${r.persenSelesai}%</b></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
        <table>
          <thead><tr>${sup.daftarKategori.map((kat) => `<th>${esc(kat)}</th>`).join("")}</tr></thead>
          <tbody><tr>${sup.daftarKategori.map((kat) => `<td class="ctr"><b>${sup.distribusiKategori[kat] ?? 0}</b></td>`).join("")}</tr></tbody>
        </table>
        <p class="catatan-kecil">Distribusi hasil supervisi disajikan secara agregat tanpa identitas skor perorangan.</p>
      </div>

      <div class="kartu-bagian">
        <h2>C. Jurnal Mengajar &amp; Guru Pengganti (${jur.hariEfektif} Hari Efektif)</h2>
        <table>
          <thead>
            <tr><th>Indikator KBM</th><th class="num">Jumlah</th><th>Tren Ketidakhadiran (Jam)</th><th class="num">Jumlah</th></tr>
          </thead>
          <tbody>
            <tr><td>Total Jam Terjadwal</td><td class="num">${jur.totalTerjadwal}</td><td>Sakit</td><td class="num">${jur.tren.SAKIT}</td></tr>
            <tr><td>KBM Terlaksana</td><td class="num">${jur.terlaksana}</td><td>Izin</td><td class="num">${jur.tren.IZIN}</td></tr>
            <tr><td>Tidak Terlaksana</td><td class="num">${jur.tidakTerlaksana}</td><td>Tugas Dinas</td><td class="num">${jur.tren.DINAS}</td></tr>
            <tr><td>Jurnal Belum Diisi / Terlambat</td><td class="num">${jur.belumDiisi} / ${jur.terlambat}</td><td>Lainnya</td><td class="num">${jur.tren.LAINNYA}</td></tr>
            <tr><td>Total Jam Guru Pengganti</td><td class="num"><b>${jur.totalJamPengganti}</b></td><td>Jam Tanpa Pengganti</td><td class="num"><b>${jur.kelasTanpaPengganti}</b></td></tr>
          </tbody>
        </table>
      </div>
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
};
