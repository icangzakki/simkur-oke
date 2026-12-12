import type { KodePeran, PrismaClient } from "@prisma/client";

type IndikatorContoh = { uraian: string; deskriptor: [string, string, string, string] };
type AspekContoh = { nama: string; indikator: IndikatorContoh[] };
type InstrumenContoh = {
  nama: string;
  kodeJenis: string;
  peranSasaran: KodePeran;
  aspek: AspekContoh[];
};

const JENIS_SUPERVISI = [
  { kode: "ADMINISTRASI", nama: "Administrasi / Perencanaan", perluMapelRombel: false },
  { kode: "PELAKSANAAN", nama: "Pelaksanaan Pembelajaran (Observasi Kelas)", perluMapelRombel: true },
  { kode: "MANAJERIAL", nama: "Manajerial Waka / Kajur", perluMapelRombel: false },
];

const INSTRUMEN_CONTOH: InstrumenContoh[] = [
  {
    nama: "Instrumen Supervisi Administrasi Kurikulum Merdeka",
    kodeJenis: "ADMINISTRASI",
    peranSasaran: "GURU",
    aspek: [
      {
        nama: "Kelengkapan Perangkat Ajar",
        indikator: [
          {
            uraian: "Kesesuaian Alur Tujuan Pembelajaran (ATP) dengan Capaian Pembelajaran (CP)",
            deskriptor: [
              "ATP belum tersedia atau tidak merujuk CP fase SMK",
              "ATP tersedia tetapi sebagian tujuan tidak selaras dengan CP",
              "ATP lengkap dan selaras dengan CP fase SMK",
              "ATP lengkap, selaras CP, sistematis, dan kontekstual dengan dunia kerja/industri",
            ],
          },
          {
            uraian: "Kelengkapan Modul Ajar dan KKTP (tujuan, langkah pembelajaran, asesmen)",
            deskriptor: [
              "Modul ajar tidak lengkap atau tanpa instrumen asesmen",
              "Komponen inti ada tetapi asesmen belum selaras KKTP",
              "Komponen inti lengkap dan asesmen sesuai KKTP",
              "Lengkap, memuat diferensiasi belajar serta asesmen diagnostik/formatif/sumatif",
            ],
          },
        ],
      },
      {
        nama: "Perencanaan Waktu dan Penilaian",
        indikator: [
          {
            uraian: "Kesesuaian Program Tahunan (Prota) dan Program Semester (Promes) dengan kalender akademik",
            deskriptor: [
              "Prota/Promes belum disusun",
              "Tersedia tetapi alokasi pekan efektif tidak sesuai kalender",
              "Tersedia dan selaras dengan pekan efektif kalender akademik",
              "Selaras kalender, realistis, dan menyediakan ruang remedi/pengayaan",
            ],
          },
        ],
      },
    ],
  },
  {
    nama: "Instrumen Observasi Pelaksanaan Pembelajaran SMK",
    kodeJenis: "PELAKSANAAN",
    peranSasaran: "GURU",
    aspek: [
      {
        nama: "Kegiatan Pendahuluan",
        indikator: [
          {
            uraian: "Guru menyiapkan kesiapan belajar siswa, apersepsi, dan menyampaikan tujuan pembelajaran",
            deskriptor: [
              "Langsung masuk materi tanpa apersepsi atau tujuan",
              "Melakukan apersepsi singkat tetapi tujuan belum jelas",
              "Menyiapkan siswa, mengaitkan materi sebelumnya, dan menyampaikan tujuan",
              "Apersepsi kontekstual dunia kerja, tujuan jelas, dan memotivasi siswa aktif",
            ],
          },
        ],
      },
      {
        nama: "Kegiatan Inti & Pengelolaan Kelas",
        indikator: [
          {
            uraian: "Penggunaan metode/media pembelajaran yang mendorong keterlibatan aktif dan praktik siswa",
            deskriptor: [
              "Dominan ceramah satu arah tanpa media pendukung",
              "Menggunakan media tetapi interaksi siswa masih terbatas",
              "Metode dan media relevan, sebagian besar siswa aktif berdiskusi/praktik",
              "Pembelajaran berpusat pada siswa, diferensiasi tampak, dan siswa aktif berkolaborasi",
            ],
          },
          {
            uraian: "Pelaksanaan asesmen formatif dan pemberian umpan balik selama proses belajar",
            deskriptor: [
              "Tidak ada pengecekan pemahaman selama pelajaran",
              "Menanyakan pemahaman secara umum tanpa umpan balik spesifik",
              "Mengecek pemahaman siswa dan memberi umpan balik konstruktif",
              "Asesmen formatif terstruktur dan langsung dipakai menyesuaikan pendampingan",
            ],
          },
        ],
      },
      {
        nama: "Kegiatan Penutup",
        indikator: [
          {
            uraian: "Refleksi bersama siswa, penyimpulan materi, dan penyampaian rencana pertemuan berikutnya",
            deskriptor: [
              "Pelajaran diakhiri mendadak tanpa refleksi atau simpulan",
              "Guru menyimpulkan sendiri tanpa melibatkan siswa",
              "Guru bersama siswa menyimpulkan materi dan melakukan refleksi singkat",
              "Refleksi bermakna, simpulan oleh siswa, dan tindak lanjut terarah jelas",
            ],
          },
        ],
      },
    ],
  },
  {
    nama: "Instrumen Supervisi Manajerial Kepala Program Keahlian",
    kodeJenis: "MANAJERIAL",
    peranSasaran: "KAJUR",
    aspek: [
      {
        nama: "Pengelolaan Kurikulum & Bengkel Jurusan",
        indikator: [
          {
            uraian: "Pembinaan penyusunan perangkat ajar dan penelaahan tepat waktu di program keahlian",
            deskriptor: [
              "Belum ada pemantauan perangkat ajar guru jurusan",
              "Pemantauan dilakukan tetapi banyak telaah melewati tenggat",
              "Pemantauan rutin dan sebagian besar telaah selesai tepat waktu",
              "Pemantauan terencana, umpan balik substantif, dan tingkat kelengkapan tinggi",
            ],
          },
          {
            uraian: "Koordinasi jadwal praktik, kebutuhan bahan, dan keselamatan kerja (K3) bengkel",
            deskriptor: [
              "Pengelolaan praktik dan K3 belum terdokumentasi",
              "Ada jadwal praktik tetapi pengawasan K3 belum konsisten",
              "Jadwal praktik tertib dan standar K3 diterapkan",
              "Tertib, terdokumentasi rapi, dan diselaraskan dengan standar industri",
            ],
          },
        ],
      },
    ],
  },
  {
    nama: "Instrumen Supervisi Manajerial Waka Kurikulum",
    kodeJenis: "MANAJERIAL",
    peranSasaran: "WAKA_KURIKULUM",
    aspek: [
      {
        nama: "Perencanaan & Pengendalian Mutu Kurikulum",
        indikator: [
          {
            uraian: "Ketersediaan kalender akademik, pembagian tugas mengajar, dan pemantauan perangkat ajar sekolah",
            deskriptor: [
              "Dokumen perencanaan belum tersedia sebelum awal semester",
              "Tersedia sebagian namun pemantauan belum berjalan rutin",
              "Lengkap sebelum semester dimulai dan pemantauan berjalan konsisten",
              "Lengkap, transparan, dan ditindaklanjuti dengan pendampingan terukur",
            ],
          },
        ],
      },
    ],
  },
];

export async function seedJenisSupervisi(db: PrismaClient) {
  const peta: Record<string, number> = {};
  for (const j of JENIS_SUPERVISI) {
    const r = await db.supervisiJenis.upsert({
      where: { kode: j.kode },
      update: { nama: j.nama, perluMapelRombel: j.perluMapelRombel },
      create: j,
    });
    peta[j.kode] = r.id;
  }
  return peta;
}

export async function seedInstrumenContoh(db: PrismaClient, tahunAjaranId: number, wakaId: string) {
  const jenis = await seedJenisSupervisi(db);
  for (const item of INSTRUMEN_CONTOH) {
    const adaSeri = await db.supervisiInstrumenSeri.findFirst({
      where: { nama: item.nama, jenisId: jenis[item.kodeJenis], peranSasaran: item.peranSasaran },
    });
    if (adaSeri) continue;

    await db.$transaction(async (tx) => {
      const seri = await tx.supervisiInstrumenSeri.create({
        data: { nama: item.nama, jenisId: jenis[item.kodeJenis], peranSasaran: item.peranSasaran },
      });
      const inst = await tx.supervisiInstrumen.create({
        data: { seriId: seri.id, versi: 1, tahunAjaranId, skalaMaks: 4, status: "DRAF", dibuatOleh: wakaId },
      });
      for (const [ai, a] of item.aspek.entries()) {
        const aDb = await tx.supervisiAspek.create({
          data: { instrumenId: inst.id, urutan: ai + 1, nama: a.nama, bobot: 1 },
        });
        for (const [ii, ind] of a.indikator.entries()) {
          const iDb = await tx.supervisiIndikator.create({
            data: { aspekId: aDb.id, urutan: ii + 1, uraian: ind.uraian, bobot: 1 },
          });
          await tx.supervisiDeskriptor.createMany({
            data: ind.deskriptor.map((uraian, idx) => ({ indikatorId: iDb.id, skor: idx + 1, uraian })),
          });
        }
      }
      // Terbitkan setelah struktur selesai dibuat (trigger mengunci setelah TERBIT)
      await tx.supervisiInstrumen.update({
        where: { id: inst.id },
        data: { status: "TERBIT", diterbitkanAt: new Date() },
      });
    });
  }
}
