import { db } from "@/server/db";
import { getSemesterAktif } from "@/server/cache";
import { cakupanKewajiban } from "@/modules/perangkat-ajar/akses";
import { ambilBaris, namaSemester, persen, rekapPer } from "@/modules/perangkat-ajar/dashboard";
import { adaTerlambat, LABEL_STATUS } from "@/modules/perangkat-ajar/status";
import { buatLembarTabel } from "../excel";
import { bungkusHtmlCetak, esc } from "../template-html";
import { kunciCakupanFilter, type DefinisiLaporan, type FilterUmum } from "../tipe";

async function muatSemester(semesterId?: number | null) {
  const s = semesterId
    ? await db.semester.findUnique({ where: { id: semesterId }, include: { tahunAjaran: true } })
    : await getSemesterAktif();
  if (!s) throw new Error("Semester tidak ditemukan atau belum ada semester aktif.");
  return s;
}

async function muatDataPerangkatAjar(pengguna: Parameters<DefinisiLaporan["ambilData"]>[0], filter: FilterUmum) {
  const c = kunciCakupanFilter(pengguna, filter);
  const cakupan = cakupanKewajiban(pengguna);
  if (!cakupan) throw new Error("Anda tidak memiliki akses ke data Perangkat Ajar.");
  const semester = await muatSemester(filter.semesterId);
  if (c.modeCakupan === "JURUSAN" && c.guruId && c.jurusanIds) {
    const g = await db.guru.findUnique({
      where: { penggunaId: c.guruId },
      select: { jurusanIndukId: true, pengampu: { where: { semesterId: semester.id }, select: { rombel: { select: { jurusanId: true } } } } },
    });
    const cocok = g && ((g.jurusanIndukId !== null && c.jurusanIds.includes(g.jurusanIndukId)) || g.pengampu.some((p) => c.jurusanIds!.includes(p.rombel.jurusanId)));
    if (!cocok) throw new Error("Guru tersebut tidak berada dalam cakupan jurusan Anda.");
  }

  const jurusanIdSingle = c.jurusanIds?.length === 1 ? c.jurusanIds[0] : null;
  const barisSemua = await ambilBaris(
    {
      AND: [
        cakupan,
        c.jurusanIds ? { pengampu: { rombel: { jurusanId: { in: c.jurusanIds } } } } : {},
        c.guruId ? { pengampu: { guruId: c.guruId } } : {},
      ],
    },
    semester.id,
    jurusanIdSingle,
  );
  const jenisList = await db.dokumenWajib.findMany({
    where: { semesterId: semester.id },
    include: { jenisDokumen: true },
    orderBy: { jenisDokumenId: "asc" },
  });
  const jurusanNama = jurusanIdSingle
    ? (await db.jurusan.findUnique({ where: { id: jurusanIdSingle }, select: { nama: true } }))?.nama ?? "Jurusan"
    : c.modeCakupan === "JURUSAN"
      ? "Jurusan Anda"
      : "Semua Jurusan";

  return { semester, baris: barisSemua, jenisList, jurusanIdSingle, jurusanNama, c };
}

// ───────── LAPORAN 1: Rekap Kelengkapan Perangkat Ajar per Guru ─────────
type BarisLap1 = {
  guruNama: string;
  jurusanNama: string;
  mapel: string;
  rombel: string;
  statusPerJenis: Record<string, { label: string; terlambat: boolean }>;
  persenLengkap: number;
};
type DataLap1 = { kolomJenis: string[]; baris: BarisLap1[]; totalKewajiban: number; totalTerkumpul: number; totalDisahkan: number };

export const laporanPaGuru: DefinisiLaporan<DataLap1> = {
  kode: "PA_GURU",
  nomorUrutKatalog: 1,
  modul: "PERANGKAT_AJAR",
  nama: "Rekap Kelengkapan Perangkat Ajar per Guru",
  deskripsi: "Status setiap jenis dokumen (ATP, KKTP, Modul Ajar, Prota, Promes), tenggat, dan penanda keterlambatan per guru.",
  orientasiDefault: "LANDSCAPE",
  formatDidukung: ["PDF", "XLSX"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"],
  bisaTerbit: true,
  parameterAktif: ["semester", "jurusan", "guru"],
  async ambilData(pengguna, filter) {
    const { semester, baris, jenisList, jurusanIdSingle, jurusanNama, c } = await muatDataPerangkatAjar(pengguna, filter);
    const kolomJenis = jenisList.map((j) => j.jenisDokumen.kode);

    // Kelompokkan per (guruId, mapel, rombel)
    const peta = new Map<string, BarisLap1 & { total: number; terkumpul: number }>();
    for (const b of baris) {
      const k = `${b.guruId}|${b.mapel}|${b.rombel}`;
      const row = peta.get(k) ?? {
        guruNama: b.guruNama, jurusanNama: b.jurusanNama, mapel: b.mapel, rombel: b.rombel,
        statusPerJenis: {}, persenLengkap: 0, total: 0, terkumpul: 0,
      };
      const kodeJenis = jenisList.find((j) => j.jenisDokumen.nama === b.jenis)?.jenisDokumen.kode ?? b.jenis;
      row.statusPerJenis[kodeJenis] = { label: LABEL_STATUS[b.status], terlambat: adaTerlambat(b.status, b.tenggat) };
      row.total++;
      if (b.status !== "BELUM" && b.status !== "REVISI") row.terkumpul++;
      peta.set(k, row);
    }

    const daftar: BarisLap1[] = [...peta.values()]
      .map((r) => ({ ...r, persenLengkap: Math.round(persen(r.terkumpul, r.total)) }))
      .sort((a, b) => a.guruNama.localeCompare(b.guruNama) || a.rombel.localeCompare(b.rombel));

    const totalTerkumpul = baris.filter((b) => b.status !== "BELUM" && b.status !== "REVISI").length;
    const totalDisahkan = baris.filter((b) => b.status === "DISAHKAN").length;

    return {
      judul: "REKAP KELENGKAPAN PERANGKAT AJAR PER GURU",
      subjudul: `Semester ${namaSemester(semester)} · ${c.modeCakupan === "GURU" ? pengguna.nama : jurusanNama}`,
      data: { kolomJenis, baris: daftar, totalKewajiban: baris.length, totalTerkumpul, totalDisahkan },
      grupKunci: `PA_GURU|sem=${semester.id}|jur=${jurusanIdSingle ?? "all"}|guru=${c.guruId ?? "all"}`,
      cakupanJurusanId: jurusanIdSingle,
      cakupanGuruId: c.guruId ?? null,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const { kolomJenis, baris, totalKewajiban, totalTerkumpul, totalDisahkan } = h.data;
    const isiBody = `
      <div class="ringkasan-grid">
        <div class="kotak-stat"><div class="angka">${baris.length}</div><div class="lbl">Pengampuan</div></div>
        <div class="kotak-stat"><div class="angka">${totalKewajiban}</div><div class="lbl">Total Kewajiban</div></div>
        <div class="kotak-stat"><div class="angka">${Math.round(persen(totalTerkumpul, totalKewajiban))}%</div><div class="lbl">Sudah Diajukan</div></div>
        <div class="kotak-stat"><div class="angka">${totalDisahkan}</div><div class="lbl">Disahkan Kepsek</div></div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width:28px">No</th>
            <th>Nama Guru</th>
            <th>Mapel &amp; Rombel</th>
            ${kolomJenis.map((j) => `<th>${esc(j)}</th>`).join("")}
            <th style="width:48px">%</th>
          </tr>
        </thead>
        <tbody>
          ${baris.length === 0 ? `<tr><td colspan="${4 + kolomJenis.length}" class="ctr">Tidak ada data kewajiban pada filter ini.</td></tr>` : baris.map((b, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td><b>${esc(b.guruNama)}</b><div class="catatan-kecil">${esc(b.jurusanNama)}</div></td>
              <td>${esc(b.mapel)} · ${esc(b.rombel)}</td>
              ${kolomJenis.map((j) => {
                const st = b.statusPerJenis[j];
                if (!st) return `<td class="ctr">-</td>`;
                return `<td class="ctr">${esc(st.label)}${st.terlambat ? ` <span class="lencana lencana-err">Telat</span>` : ""}</td>`;
              }).join("")}
              <td class="num"><b>${b.persenLengkap}%</b></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
      <p class="catatan-kecil">Keterangan: label "Telat" menandakan dokumen berstatus Belum/Revisi yang telah melewati tenggat.</p>
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
  isiWorkbook(wb, h) {
    const { kolomJenis, baris } = h.data;
    buatLembarTabel(wb, {
      namaSheet: "Perangkat Ajar Guru",
      judul: h.judul,
      subjudul: h.subjudul,
      kolom: [
        { header: "No", width: 6 },
        { header: "Nama Guru", width: 26 },
        { header: "Jurusan", width: 20 },
        { header: "Mapel", width: 24 },
        { header: "Rombel", width: 14 },
        ...kolomJenis.map((j) => ({ header: j, width: 16 })),
        { header: "Kelengkapan (%)", width: 16, numFmt: "0%" },
      ],
      baris: baris.map((b, i) => [
        i + 1, b.guruNama, b.jurusanNama, b.mapel, b.rombel,
        ...kolomJenis.map((j) => {
          const st = b.statusPerJenis[j];
          return st ? `${st.label}${st.terlambat ? " (Terlambat)" : ""}` : "-";
        }),
        b.persenLengkap / 100,
      ]),
    });
  },
};

// ───────── LAPORAN 2: Rekap Perangkat Ajar per Jurusan & Semester ─────────
type DataLap2 = { baris: { nama: string; total: number; terkumpul: number; disahkan: number; persenTerkumpul: number; persenSah: number }[] };

export const laporanPaJurusan: DefinisiLaporan<DataLap2> = {
  kode: "PA_JURUSAN",
  nomorUrutKatalog: 2,
  modul: "PERANGKAT_AJAR",
  nama: "Rekap Perangkat Ajar per Jurusan & Semester",
  deskripsi: "Persentase kelengkapan dan pengesahan perangkat ajar untuk setiap program keahlian.",
  orientasiDefault: "PORTRAIT",
  formatDidukung: ["PDF", "XLSX"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR"],
  bisaTerbit: true,
  parameterAktif: ["semester", "jurusan"],
  async ambilData(pengguna, filter) {
    const { semester, baris, jurusanIdSingle, jurusanNama } = await muatDataPerangkatAjar(pengguna, filter);
    const rekap = rekapPer(baris, (b) => [b.jurusanId, b.jurusanNama]).map((r) => ({
      nama: r.nama, total: r.total, terkumpul: r.terkumpul, disahkan: r.disahkan,
      persenTerkumpul: Math.round(persen(r.terkumpul, r.total)),
      persenSah: Math.round(persen(r.disahkan, r.total)),
    }));
    return {
      judul: "REKAP PERANGKAT AJAR PER JURUSAN",
      subjudul: `Semester ${namaSemester(semester)} · ${jurusanNama}`,
      data: { baris: rekap },
      grupKunci: `PA_JURUSAN|sem=${semester.id}|jur=${jurusanIdSingle ?? "all"}`,
      cakupanJurusanId: jurusanIdSingle,
      cakupanGuruId: null,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const { baris } = h.data;
    const tot = baris.reduce((a, b) => ({ t: a.t + b.total, k: a.k + b.terkumpul, s: a.s + b.disahkan }), { t: 0, k: 0, s: 0 });
    const isiBody = `
      <table>
        <thead>
          <tr><th style="width:32px">No</th><th>Program Keahlian / Jurusan</th><th class="num">Total Wajib</th><th class="num">Sudah Diajukan</th><th class="num">% Kelengkapan</th><th class="num">Disahkan</th><th class="num">% Sah</th></tr>
        </thead>
        <tbody>
          ${baris.length === 0 ? `<tr><td colspan="7" class="ctr">Belum ada data.</td></tr>` : baris.map((r, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td>${esc(r.nama)}</td>
              <td class="num">${r.total}</td>
              <td class="num">${r.terkumpul}</td>
              <td class="num"><b>${r.persenTerkumpul}%</b></td>
              <td class="num">${r.disahkan}</td>
              <td class="num">${r.persenSah}%</td>
            </tr>
          `).join("")}
        </tbody>
        <tfoot>
          <tr>
            <th colspan="2">TOTAL SEKOLAH / CAKUPAN</th>
            <th class="num">${tot.t}</th>
            <th class="num">${tot.k}</th>
            <th class="num">${Math.round(persen(tot.k, tot.t))}%</th>
            <th class="num">${tot.s}</th>
            <th class="num">${Math.round(persen(tot.s, tot.t))}%</th>
          </tr>
        </tfoot>
      </table>
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
  isiWorkbook(wb, h) {
    buatLembarTabel(wb, {
      namaSheet: "Rekap Jurusan",
      judul: h.judul,
      subjudul: h.subjudul,
      kolom: [
        { header: "No", width: 6 },
        { header: "Jurusan", width: 32 },
        { header: "Total Wajib", width: 14 },
        { header: "Sudah Diajukan", width: 16 },
        { header: "% Kelengkapan", width: 16, numFmt: "0%" },
        { header: "Disahkan", width: 14 },
        { header: "% Disahkan", width: 14, numFmt: "0%" },
      ],
      baris: h.data.baris.map((r, i) => [i + 1, r.nama, r.total, r.terkumpul, r.persenTerkumpul / 100, r.disahkan, r.persenSah / 100]),
    });
  },
};

// ───────── LAPORAN 3: Daftar Guru Belum Mengumpulkan / Masih Revisi ─────────
type DataLap3 = { baris: { guruNama: string; jurusanNama: string; mapel: string; rombel: string; jenis: string; status: string; tenggat: string; terlambat: boolean }[] };

export const laporanPaBelum: DefinisiLaporan<DataLap3> = {
  kode: "PA_BELUM",
  nomorUrutKatalog: 3,
  modul: "PERANGKAT_AJAR",
  nama: "Daftar Guru Belum Mengumpulkan / Masih Revisi",
  deskripsi: "Rincian kewajiban perangkat ajar yang masih berstatus Belum atau Revisi untuk bahan tindak lanjut pembinaan.",
  orientasiDefault: "LANDSCAPE",
  formatDidukung: ["PDF", "XLSX"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR"],
  bisaTerbit: true,
  parameterAktif: ["semester", "jurusan"],
  async ambilData(pengguna, filter) {
    const { semester, baris, jurusanIdSingle, jurusanNama } = await muatDataPerangkatAjar(pengguna, filter);
    const tertunda = baris
      .filter((b) => b.status === "BELUM" || b.status === "REVISI")
      .sort((a, b) => a.guruNama.localeCompare(b.guruNama) || a.tenggat.getTime() - b.tenggat.getTime())
      .map((b) => ({
        guruNama: b.guruNama, jurusanNama: b.jurusanNama, mapel: b.mapel, rombel: b.rombel,
        jenis: b.jenis, status: LABEL_STATUS[b.status],
        tenggat: b.tenggat.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Makassar" }),
        terlambat: adaTerlambat(b.status, b.tenggat),
      }));

    return {
      judul: "DAFTAR GURU BELUM MENGUMPULKAN / REVISI PERANGKAT AJAR",
      subjudul: `Semester ${namaSemester(semester)} · ${jurusanNama} · Total ${tertunda.length} dokumen tertunda`,
      data: { baris: tertunda },
      grupKunci: `PA_BELUM|sem=${semester.id}|jur=${jurusanIdSingle ?? "all"}`,
      cakupanJurusanId: jurusanIdSingle,
      cakupanGuruId: null,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const { baris } = h.data;
    const isiBody = `
      <table>
        <thead><tr><th style="width:30px">No</th><th>Nama Guru</th><th>Jurusan</th><th>Mapel &amp; Rombel</th><th>Jenis Dokumen</th><th>Tenggat</th><th>Status</th></tr></thead>
        <tbody>
          ${baris.length === 0 ? `<tr><td colspan="7" class="ctr">Seluruh guru telah mengumpulkan perangkat ajar.</td></tr>` : baris.map((b, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td>${esc(b.guruNama)}</td>
              <td>${esc(b.jurusanNama)}</td>
              <td>${esc(b.mapel)} · ${esc(b.rombel)}</td>
              <td>${esc(b.jenis)}</td>
              <td class="ctr">${esc(b.tenggat)}</td>
              <td class="ctr">${esc(b.status)}${b.terlambat ? ` <span class="lencana lencana-err">Terlambat</span>` : ""}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
  isiWorkbook(wb, h) {
    buatLembarTabel(wb, {
      namaSheet: "Belum & Revisi",
      judul: h.judul,
      subjudul: h.subjudul,
      kolom: [
        { header: "No", width: 6 }, { header: "Nama Guru", width: 26 }, { header: "Jurusan", width: 22 },
        { header: "Mapel", width: 22 }, { header: "Rombel", width: 14 }, { header: "Jenis Dokumen", width: 24 },
        { header: "Tenggat", width: 15 }, { header: "Status", width: 14 }, { header: "Terlambat", width: 12 },
      ],
      baris: h.data.baris.map((b, i) => [i + 1, b.guruNama, b.jurusanNama, b.mapel, b.rombel, b.jenis, b.tenggat, b.status, b.terlambat]),
    });
  },
};
