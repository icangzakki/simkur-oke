import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { formatTanggalLengkap, hariIso, tanggalWita, validYmd, ymdKeDate } from "@/lib/wita";
import { jurnalTerkunci } from "@/modules/jurnal/jurnal";
import { bacaPengaturanJurnal } from "@/modules/jurnal/pengaturan";
import { aksiKirimJurnal } from "./actions";
import { FormIsiJurnal } from "./form-isi";

export const metadata = { title: "Isi Jurnal Mengajar" };

export default async function HalamanIsiJurnal({
  params, searchParams,
}: {
  params: Promise<{ slotId: string }>;
  searchParams: Promise<{ tanggal?: string }>;
}) {
  const guru = await wajibPeran("GURU");
  const slotId = Number((await params).slotId);
  const tanggal = (await searchParams).tanggal ?? tanggalWita();
  if (!Number.isInteger(slotId) || !validYmd(tanggal)) notFound();

  const [slot, pengaturan] = await Promise.all([
    db.jadwalSlot.findUnique({
      where: { id: slotId },
      include: { versi: true, mapel: true, rombel: true, guru: { include: { pengguna: { select: { nama: true } } } } },
    }),
    bacaPengaturanJurnal(),
  ]);
  if (!slot || slot.hari !== hariIso(tanggal)) notFound();

  const tglDate = ymdKeDate(tanggal);
  // Verifikasi: guru reguler ATAU guru pengganti dikonfirmasi
  let tugasPengganti = null;
  if (slot.guruId !== guru.id) {
    tugasPengganti = await db.penugasanPengganti.findFirst({
      where: {
        guruPenggantiId: guru.id,
        tanggal: tglDate,
        status: "DIKONFIRMASI",
        berhalanganJam: { jadwalSlotId: slot.id, status: { in: ["PENGGANTI_KONFIRMASI", "TERLAKSANA"] } },
      },
      include: { berhalanganJam: { include: { berhalangan: { select: { tugasSiswa: true } } } } },
    });
    if (!tugasPengganti) notFound();
  }

  const [lama, perangkatAjar] = await Promise.all([
    db.jurnal.findUnique({ where: { tanggal_jadwalSlotId: { tanggal: tglDate, jadwalSlotId: slot.id } } }),
    // Hanya dokumen Perangkat Ajar milik guru pengisi sendiri (integrasi Tahap 1)
    db.kewajiban.findMany({
      where: { pengampu: { guruId: guru.id, semesterId: slot.versi.semesterId } },
      include: { dokumenWajib: { include: { jenisDokumen: true } }, pengampu: { include: { mapel: true, rombel: true } } },
      orderBy: [{ pengampu: { mapel: { nama: "asc" } } }, { dokumenWajib: { jenisDokumenId: "asc" } }],
    }),
  ]);

  if (lama && lama.guruPengisiId !== guru.id) notFound();
  if (lama && jurnalTerkunci(lama, pengaturan.jendelaEditMenit)) redirect(`/jurnal/${lama.id}`);

  // Bantuan pengisian cepat: ingat jumlah siswa terakhir di rombel yang sama jika draf baru
  const terakhirRombel = !lama
    ? await db.jurnal.findFirst({
        where: { jadwalSlot: { rombelId: slot.rombelId }, terlaksana: true, hadir: { gt: 0 } },
        orderBy: { id: "desc" },
        select: { hadir: true, sakit: true, izin: true, alfa: true },
      })
    : null;
  const perkiraanTotal = terakhirRombel ? terakhirRombel.hadir + terakhirRombel.sakit + terakhirRombel.izin + terakhirRombel.alfa : 0;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3"><Link href="/guru/jurnal" className="text-sm font-medium text-brand-600 hover:underline">← Jurnal Hari Ini</Link></div>
      <JudulHalaman
        judul={`${slot.rombel.nama} · ${slot.mapel.nama}`}
        deskripsi={`${formatTanggalLengkap(tanggal)} · Jam ke-${slot.jamKe} (${slot.jamMulai}–${slot.jamSelesai} WITA)${slot.ruang ? ` · ${slot.ruang}` : ""}`}
      />

      {tugasPengganti && (
        <div className="mb-4 rounded-2xl border border-brand-100 bg-brand-50 p-3.5 text-sm">
          <p className="font-semibold text-brand-700">Mengisi sebagai Guru Pengganti (menggantikan {slot.guru.pengguna.nama})</p>
          {tugasPengganti.berhalanganJam.berhalangan.tugasSiswa && (
            <p className="mt-1 whitespace-pre-wrap text-slate-700">
              <b>Titipan tugas/materi:</b> {tugasPengganti.berhalanganJam.berhalangan.tugasSiswa}
            </p>
          )}
        </div>
      )}

      <FormIsiJurnal
        tanggal={tanggal}
        jadwalSlotId={slot.id}
        awal={{
          terlaksana: lama?.terlaksana ?? true,
          kategoriTidakTerlaksana: lama?.kategoriTidakTerlaksana ?? "KEGIATAN_SEKOLAH",
          alasanTidakTerlaksana: lama?.alasanTidakTerlaksana ?? "",
          materi: lama?.materi ?? "",
          ringkasan: lama?.ringkasan ?? "",
          hadir: lama?.hadir ?? perkiraanTotal,
          sakit: lama?.sakit ?? 0,
          izin: lama?.izin ?? 0,
          alfa: lama?.alfa ?? 0,
          namaTidakHadir: lama?.namaTidakHadir ?? "",
          kendala: lama?.kendala ?? "",
          kewajibanId: lama?.kewajibanId ? String(lama.kewajibanId) : "",
        }}
        perangkatAjar={perangkatAjar.map((k) => ({
          id: k.id,
          label: `${k.dokumenWajib.jenisDokumen.nama} · ${k.pengampu.mapel.nama} (${k.pengampu.rombel.nama})`,
        }))}
        aksi={aksiKirimJurnal}
      />
    </div>
  );
}
