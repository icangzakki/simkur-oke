import { db } from "@/server/db";
import { getSemesterAktif } from "@/server/cache";
import { namaSemester, persen } from "@/modules/perangkat-ajar/dashboard";
import { bolehLihatSupervisi, cakupanSupervisi } from "@/modules/supervisi/akses";
import { fmtTanggalWita, LABEL_STATUS_RTL, rtlTerlambat } from "@/modules/supervisi/status";
import { buatLembarTabel } from "../excel";
import { bungkusHtmlCetak, esc, renderBlokTtd } from "../template-html";
import { kunciCakupanFilter, type DefinisiLaporan } from "../tipe";

async function muatSemester(semesterId?: number | null) {
  const s = semesterId
    ? await db.semester.findUnique({ where: { id: semesterId }, include: { tahunAjaran: true } })
    : await getSemesterAktif();
  if (!s) throw new Error("Semester tidak ditemukan.");
  return s;
}

// ───────── LAPORAN 4: Lembar Hasil Supervisi per Guru ─────────
type DataLap4 = {
  supervisiId: number;
  subjekNama: string;
  subjekNip: string;
  penilaiNama: string;
  penilaiNip: string;
  jenisNama: string;
  instrumenNama: string;
  mapelRombel: string | null;
  tanggal: string;
  skalaMaks: number;
  skorAkhir: number;
  persen: number;
  kategori: string;
  kesimpulan: string;
  kekuatan: string;
  areaPerbaikan: string;
  aspek: {
    urutan: number;
    nama: string;
    indikator: { urutan: number; uraian: string; skor: number; catatan: string }[];
  }[];
  catatanWaka: { penulis: string; isi: string }[];
};

export const laporanSupHasil: DefinisiLaporan<DataLap4> = {
  kode: "SUP_HASIL",
  nomorUrutKatalog: 4,
  modul: "SUPERVISI",
  nama: "Lembar Hasil Supervisi per Guru",
  deskripsi: "Lembar resmi per sesi supervisi terkunci: aspek, skor, kategori, catatan, kesimpulan, dan tanda tangan penilai, guru, serta Kepala Sekolah.",
  orientasiDefault: "PORTRAIT",
  formatDidukung: ["PDF"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"],
  bisaTerbit: true,
  parameterAktif: ["semester", "supervisi"],
  async ambilData(pengguna, filter) {
    const c = kunciCakupanFilter(pengguna, filter);
    const semester = await muatSemester(filter.semesterId);
    if (c.modeCakupan === "JURUSAN" && c.guruId && c.jurusanIds) {
      const g = await db.guru.findUnique({
        where: { penggunaId: c.guruId },
        select: { jurusanIndukId: true, pengampu: { where: { semesterId: semester.id }, select: { rombel: { select: { jurusanId: true } } } } },
      });
      const cocok = g && ((g.jurusanIndukId !== null && c.jurusanIds.includes(g.jurusanIndukId)) || g.pengampu.some((p) => c.jurusanIds!.includes(p.rombel.jurusanId)));
      if (!cocok) throw new Error("Guru tersebut tidak berada dalam cakupan jurusan Anda.");
    }

    const supervisi = filter.supervisiId
      ? await db.supervisi.findUnique({
          where: { id: filter.supervisiId },
          include: {
            jenis: true,
            subjek: { select: { id: true, nama: true, nip: true } },
            penilai: { select: { id: true, nama: true, nip: true } },
            pengampu: { include: { mapel: true, rombel: true } },
            instrumen: {
              include: {
                seri: true,
                aspek: { orderBy: { urutan: "asc" }, include: { indikator: { orderBy: { urutan: "asc" } } } },
              },
            },
            skor: true,
            hasil: true,
            catatanWaka: { orderBy: { dibuatAt: "asc" } },
          },
        })
      : await db.supervisi.findFirst({
          where: {
            semesterId: semester.id,
            status: "TERKUNCI",
            ...(c.guruId ? { subjekId: c.guruId } : {}),
            ...(c.jurusanIds ? { jurusanId: { in: c.jurusanIds } } : {}),
          },
          include: {
            jenis: true,
            subjek: { select: { id: true, nama: true, nip: true } },
            penilai: { select: { id: true, nama: true, nip: true } },
            pengampu: { include: { mapel: true, rombel: true } },
            instrumen: {
              include: {
                seri: true,
                aspek: { orderBy: { urutan: "asc" }, include: { indikator: { orderBy: { urutan: "asc" } } } },
              },
            },
            skor: true,
            hasil: true,
            catatanWaka: { orderBy: { dibuatAt: "asc" } },
          },
          orderBy: { dikunciAt: "desc" },
        });

    if (!supervisi || supervisi.status !== "TERKUNCI" || !supervisi.hasil) {
      throw new Error("Belum ada hasil supervisi terkunci yang sesuai dengan pilihan Anda.");
    }
    if (!bolehLihatSupervisi(pengguna, supervisi)) {
      throw new Error("Anda tidak memiliki akses ke hasil supervisi tersebut.");
    }

    const petaSkor = new Map(supervisi.skor.map((s) => [s.indikatorId, s]));
    const penulisIds = [...new Set(supervisi.catatanWaka.map((x) => x.penulisId))];
    const penulisMap = new Map(
      (await db.pengguna.findMany({ where: { id: { in: penulisIds } }, select: { id: true, nama: true } })).map((p) => [p.id, p.nama]),
    );

    return {
      judul: "LEMBAR HASIL SUPERVISI PEMBELAJARAN",
      subjudul: `Semester ${namaSemester(semester)} · ${supervisi.jenis.nama}`,
      data: {
        supervisiId: supervisi.id,
        subjekNama: supervisi.subjek.nama,
        subjekNip: supervisi.subjek.nip ?? "-",
        penilaiNama: supervisi.penilai.nama,
        penilaiNip: supervisi.penilai.nip ?? "-",
        jenisNama: supervisi.jenis.nama,
        instrumenNama: `${supervisi.instrumen.seri.nama} (v${supervisi.instrumen.versi})`,
        mapelRombel: supervisi.pengampu ? `${supervisi.pengampu.mapel.nama} · ${supervisi.pengampu.rombel.nama}` : null,
        tanggal: fmtTanggalWita(supervisi.mulai),
        skalaMaks: supervisi.instrumen.skalaMaks,
        skorAkhir: Number(supervisi.hasil.skorAkhir ?? 0),
        persen: Number(supervisi.hasil.persen ?? 0),
        kategori: supervisi.hasil.kategori ?? "-",
        kesimpulan: supervisi.hasil.kesimpulan,
        kekuatan: supervisi.hasil.kekuatan,
        areaPerbaikan: supervisi.hasil.areaPerbaikan,
        aspek: supervisi.instrumen.aspek.map((a) => ({
          urutan: a.urutan,
          nama: a.nama,
          indikator: a.indikator.map((ind) => ({
            urutan: ind.urutan,
            uraian: ind.uraian,
            skor: petaSkor.get(ind.id)?.skor ?? 0,
            catatan: petaSkor.get(ind.id)?.catatan ?? "",
          })),
        })),
        catatanWaka: supervisi.catatanWaka.map((x) => ({ penulis: penulisMap.get(x.penulisId) ?? "Waka Kurikulum", isi: x.isi })),
      },
      grupKunci: `SUP_HASIL|id=${supervisi.id}`,
      cakupanJurusanId: supervisi.jurusanId,
      cakupanGuruId: supervisi.subjekId,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const d = h.data;
    const isiBody = `
      <table class="meta-tabel">
        <tr><td style="width:18%"><b>Nama Subjek</b></td><td style="width:32%">: ${esc(d.subjekNama)}</td><td style="width:18%"><b>Tanggal</b></td><td>: ${esc(d.tanggal)}</td></tr>
        <tr><td><b>Penilai</b></td><td>: ${esc(d.penilaiNama)}</td><td><b>Jenis</b></td><td>: ${esc(d.jenisNama)}</td></tr>
        <tr><td><b>Instrumen</b></td><td>: ${esc(d.instrumenNama)}</td><td><b>Mapel / Kelas</b></td><td>: ${esc(d.mapelRombel ?? "-")}</td></tr>
      </table>

      <div class="ringkasan-grid" style="grid-template-columns:repeat(3,1fr)">
        <div class="kotak-stat"><div class="angka">${d.skorAkhir.toFixed(2)} / ${d.skalaMaks}</div><div class="lbl">Skor Akhir</div></div>
        <div class="kotak-stat"><div class="angka">${d.persen.toFixed(1)}%</div><div class="lbl">Persentase</div></div>
        <div class="kotak-stat"><div class="angka">${esc(d.kategori)}</div><div class="lbl">Kategori Hasil</div></div>
      </div>

      <table>
        <thead><tr><th style="width:42px">Kode</th><th>Aspek &amp; Indikator Penilaian</th><th style="width:52px">Skor</th><th style="width:28%">Catatan Penilai</th></tr></thead>
        <tbody>
          ${d.aspek.map((a) => `
            <tr style="background:#f5f4fb"><td colspan="4"><b>${a.urutan}. ${esc(a.nama)}</b></td></tr>
            ${a.indikator.map((ind) => `
              <tr>
                <td class="ctr">${a.urutan}.${ind.urutan}</td>
                <td>${esc(ind.uraian)}</td>
                <td class="ctr"><b>${ind.skor}</b></td>
                <td>${esc(ind.catatan || "-")}</td>
              </tr>
            `).join("")}
          `).join("")}
        </tbody>
      </table>

      <div class="kartu-bagian">
        <h2>Kesimpulan &amp; Rekomendasi</h2>
        <p><b>Kesimpulan Umum:</b> ${esc(d.kesimpulan || "-")}</p>
        <p><b>Kekuatan:</b> ${esc(d.kekuatan || "-")}</p>
        <p><b>Area Perbaikan:</b> ${esc(d.areaPerbaikan || "-")}</p>
        ${d.catatanWaka.length > 0 ? `<p><b>Catatan Waka Kurikulum:</b> ${d.catatanWaka.map((c) => `${esc(c.isi)} (${esc(c.penulis)})`).join("; ")}</p>` : ""}
      </div>

      ${renderBlokTtd(
        k.tanggalSurat,
        { jabatanAtas: "", jabatan: "Guru / Subjek yang Dinilai", nama: d.subjekNama, nip: d.subjekNip },
        { jabatan: "Penilai / Supervisor", nama: d.penilaiNama, nip: d.penilaiNip },
        { jabatanAtas: "Mengetahui,", jabatan: "Kepala Sekolah", nama: k.pengaturan.namaKepsek, nip: k.pengaturan.nipKepsek },
      )}
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody, sembunyikanTtdDefault: true });
  },
};

// ───────── LAPORAN 5: Rekap Supervisi per Jurusan (AGREGAT TANPA NAMA/SKOR GURU) ─────────
type BarisLap5 = {
  jurusan: string;
  terjadwal: number;
  terlaksana: number;
  belum: number;
  kategori: Record<string, number>;
};
type DataLap5 = { daftarKategori: string[]; baris: BarisLap5[] };

export const laporanSupRekap: DefinisiLaporan<DataLap5> = {
  kode: "SUP_REKAP",
  nomorUrutKatalog: 5,
  modul: "SUPERVISI",
  nama: "Rekap Supervisi per Jurusan (Agregat)",
  deskripsi: "Jumlah supervisi terjadwal/terlaksana/belum dan distribusi kategori secara agregat tanpa nama maupun perbandingan skor guru.",
  orientasiDefault: "LANDSCAPE",
  formatDidukung: ["PDF", "XLSX"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR"],
  bisaTerbit: true,
  parameterAktif: ["semester", "jurusan"],
  async ambilData(pengguna, filter) {
    const c = kunciCakupanFilter(pengguna, filter);
    const cakupan = cakupanSupervisi(pengguna);
    if (!cakupan) throw new Error("Anda tidak memiliki akses ke laporan supervisi.");
    const semester = await muatSemester(filter.semesterId);
    if (c.modeCakupan === "JURUSAN" && c.guruId && c.jurusanIds) {
      const g = await db.guru.findUnique({
        where: { penggunaId: c.guruId },
        select: { jurusanIndukId: true, pengampu: { where: { semesterId: semester.id }, select: { rombel: { select: { jurusanId: true } } } } },
      });
      const cocok = g && ((g.jurusanIndukId !== null && c.jurusanIds.includes(g.jurusanIndukId)) || g.pengampu.some((p) => c.jurusanIds!.includes(p.rombel.jurusanId)));
      if (!cocok) throw new Error("Guru tersebut tidak berada dalam cakupan jurusan Anda.");
    }

    const [jurusanList, supervisi] = await Promise.all([
      db.jurusan.findMany({ where: c.jurusanIds ? { id: { in: c.jurusanIds } } : {}, orderBy: { nama: "asc" } }),
      db.supervisi.findMany({
        where: {
          AND: [
            cakupan,
            { semesterId: semester.id, status: { not: "DIBATALKAN" } },
            c.jurusanIds ? { jurusanId: { in: c.jurusanIds } } : {},
          ],
        },
        select: { jurusanId: true, status: true, hasil: { select: { kategori: true } } },
      }),
    ]);

    const katSet = new Set<string>(["Sangat Baik", "Baik", "Cukup", "Kurang"]);
    for (const s of supervisi) if (s.status === "TERKUNCI" && s.hasil?.kategori) katSet.add(s.hasil.kategori);
    const daftarKategori = [...katSet];

    const baris: BarisLap5[] = jurusanList.map((j) => {
      const item = supervisi.filter((s) => s.jurusanId === j.id);
      const terlaksana = item.filter((s) => s.status === "TERKUNCI");
      const belum = item.filter((s) => s.status === "DIJADWALKAN" || s.status === "DRAF").length;
      const kategori: Record<string, number> = {};
      for (const k of daftarKategori) kategori[k] = 0;
      for (const s of terlaksana) {
        const nm = s.hasil?.kategori ?? "Lainnya";
        kategori[nm] = (kategori[nm] ?? 0) + 1;
      }
      return { jurusan: j.nama, terjadwal: item.length, terlaksana: terlaksana.length, belum, kategori };
    });

    const jurId = c.jurusanIds?.length === 1 ? c.jurusanIds[0] : null;
    return {
      judul: "REKAP PELAKSANAAN SUPERVISI PEMBELAJARAN (AGREGAT)",
      subjudul: `Semester ${namaSemester(semester)} · Distribusi kategori agregat tanpa identitas skor perorangan`,
      data: { daftarKategori, baris },
      grupKunci: `SUP_REKAP|sem=${semester.id}|jur=${jurId ?? "all"}`,
      cakupanJurusanId: jurId,
      cakupanGuruId: null,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const { daftarKategori, baris } = h.data;
    const isiBody = `
      <table>
        <thead>
          <tr>
            <th style="width:30px">No</th>
            <th>Jurusan</th>
            <th class="num">Total Sesi</th>
            <th class="num">Terlaksana</th>
            <th class="num">Belum</th>
            <th class="num">% Selesai</th>
            ${daftarKategori.map((kat) => `<th class="num">${esc(kat)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${baris.length === 0 ? `<tr><td colspan="${6 + daftarKategori.length}" class="ctr">Belum ada data supervisi.</td></tr>` : baris.map((r, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td>${esc(r.jurusan)}</td>
              <td class="num">${r.terjadwal}</td>
              <td class="num">${r.terlaksana}</td>
              <td class="num">${r.belum}</td>
              <td class="num"><b>${Math.round(persen(r.terlaksana, r.terjadwal))}%</b></td>
              ${daftarKategori.map((kat) => `<td class="num">${r.kategori[kat] ?? 0}</td>`).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
      <p class="catatan-kecil">Catatan kerahasiaan: laporan ini menyajikan angka agregat saja tanpa membandingkan skor antar guru.</p>
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
  isiWorkbook(wb, h) {
    const { daftarKategori, baris } = h.data;
    buatLembarTabel(wb, {
      namaSheet: "Rekap Supervisi",
      judul: h.judul,
      subjudul: h.subjudul,
      kolom: [
        { header: "No", width: 6 }, { header: "Jurusan", width: 30 }, { header: "Total Sesi", width: 12 },
        { header: "Terlaksana", width: 12 }, { header: "Belum", width: 10 }, { header: "% Selesai", width: 12, numFmt: "0%" },
        ...daftarKategori.map((k) => ({ header: k, width: 14 })),
      ],
      baris: baris.map((r, i) => [
        i + 1, r.jurusan, r.terjadwal, r.terlaksana, r.belum, persen(r.terlaksana, r.terjadwal) / 100,
        ...daftarKategori.map((k) => r.kategori[k] ?? 0),
      ]),
    });
  },
};

// ───────── LAPORAN 6: Daftar Rencana Tindak Lanjut (RTL) ─────────
type DataLap6 = { baris: { subjek: string; jurusan: string; jenis: string; uraian: string; tenggat: string; status: string; terlambat: boolean }[] };

export const laporanSupRtl: DefinisiLaporan<DataLap6> = {
  kode: "SUP_RTL",
  nomorUrutKatalog: 6,
  modul: "SUPERVISI",
  nama: "Daftar Rencana Tindak Lanjut (RTL) Supervisi",
  deskripsi: "Daftar rencana tindak lanjut hasil supervisi lengkap dengan status progres, tenggat, dan penanda keterlambatan.",
  orientasiDefault: "LANDSCAPE",
  formatDidukung: ["PDF", "XLSX"],
  peranDiizinkan: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"],
  bisaTerbit: true,
  parameterAktif: ["semester", "jurusan", "guru"],
  async ambilData(pengguna, filter) {
    const c = kunciCakupanFilter(pengguna, filter);
    const cakupan = cakupanSupervisi(pengguna);
    if (!cakupan) throw new Error("Anda tidak memiliki akses ke laporan RTL.");
    const semester = await muatSemester(filter.semesterId);
    if (c.modeCakupan === "JURUSAN" && c.guruId && c.jurusanIds) {
      const g = await db.guru.findUnique({
        where: { penggunaId: c.guruId },
        select: { jurusanIndukId: true, pengampu: { where: { semesterId: semester.id }, select: { rombel: { select: { jurusanId: true } } } } },
      });
      const cocok = g && ((g.jurusanIndukId !== null && c.jurusanIds.includes(g.jurusanIndukId)) || g.pengampu.some((p) => c.jurusanIds!.includes(p.rombel.jurusanId)));
      if (!cocok) throw new Error("Guru tersebut tidak berada dalam cakupan jurusan Anda.");
    }

    const rows = await db.supervisiRtl.findMany({
      where: {
        supervisi: {
          AND: [
            cakupan,
            { semesterId: semester.id, status: "TERKUNCI" },
            c.jurusanIds ? { jurusanId: { in: c.jurusanIds } } : {},
            c.guruId ? { subjekId: c.guruId } : {},
          ],
        },
      },
      include: {
        supervisi: { select: { subjek: { select: { nama: true } }, jurusan: { select: { nama: true } }, jenis: { select: { nama: true } } } },
      },
      orderBy: { tenggat: "asc" },
    });

    const jurId = c.jurusanIds?.length === 1 ? c.jurusanIds[0] : null;
    return {
      judul: "DAFTAR RENCANA TINDAK LANJUT (RTL) SUPERVISI",
      subjudul: `Semester ${namaSemester(semester)} · Total ${rows.length} rencana tindak lanjut`,
      data: {
        baris: rows.map((r) => ({
          subjek: r.supervisi.subjek.nama,
          jurusan: r.supervisi.jurusan?.nama ?? "-",
          jenis: r.supervisi.jenis.nama,
          uraian: r.uraian,
          tenggat: fmtTanggalWita(r.tenggat),
          status: LABEL_STATUS_RTL[r.status],
          terlambat: rtlTerlambat(r.status, r.tenggat),
        })),
      },
      grupKunci: `SUP_RTL|sem=${semester.id}|jur=${jurId ?? "all"}|guru=${c.guruId ?? "all"}`,
      cakupanJurusanId: jurId,
      cakupanGuruId: c.guruId ?? null,
      memuatUraianSensitif: false,
      tahunAjaranId: semester.tahunAjaranId,
    };
  },
  renderHtml(h, k) {
    const { baris } = h.data;
    const isiBody = `
      <table>
        <thead><tr><th style="width:30px">No</th><th>Nama Guru</th><th>Jurusan</th><th>Jenis Supervisi</th><th>Uraian Tindak Lanjut</th><th>Tenggat</th><th>Status</th></tr></thead>
        <tbody>
          ${baris.length === 0 ? `<tr><td colspan="7" class="ctr">Belum ada rencana tindak lanjut.</td></tr>` : baris.map((b, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td>${esc(b.subjek)}</td>
              <td>${esc(b.jurusan)}</td>
              <td>${esc(b.jenis)}</td>
              <td>${esc(b.uraian)}</td>
              <td class="ctr">${esc(b.tenggat)}</td>
              <td class="ctr">${esc(b.status)}${b.terlambat ? ` <span class="lencana lencana-err">Lewat</span>` : ""}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
    return bungkusHtmlCetak({ judul: h.judul, subjudul: h.subjudul, konteks: k, isiBody });
  },
  isiWorkbook(wb, h) {
    buatLembarTabel(wb, {
      namaSheet: "RTL Supervisi",
      judul: h.judul,
      subjudul: h.subjudul,
      kolom: [
        { header: "No", width: 6 }, { header: "Nama Guru", width: 24 }, { header: "Jurusan", width: 20 },
        { header: "Jenis", width: 22 }, { header: "Uraian Tindak Lanjut", width: 38 }, { header: "Tenggat", width: 15 },
        { header: "Status", width: 18 }, { header: "Lewat Tenggat", width: 14 },
      ],
      baris: h.data.baris.map((b, i) => [i + 1, b.subjek, b.jurusan, b.jenis, b.uraian, b.tenggat, b.status, b.terlambat]),
    });
  },
};
