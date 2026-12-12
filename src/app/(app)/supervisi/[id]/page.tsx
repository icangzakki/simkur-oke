import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { wajibLogin } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { LencanaStatus } from "@/components/lencana";
import { NAMA_PERAN } from "@/lib/menu";
import { bolehBeriCatatanWaka, bolehBukaKunci, bolehLihatSupervisi, bolehNilaiSupervisi } from "@/modules/supervisi/akses";
import { ambilPerangkatAjarSubjek } from "@/modules/supervisi/integrasi";
import {
  fmtJamWita, fmtTanggalWita, fmtWita,
  LABEL_STATUS_RTL, LABEL_STATUS_SUPERVISI, rtlTerlambat,
  WARNA_STATUS_RTL, WARNA_STATUS_SUPERVISI,
} from "@/modules/supervisi/status";
import { aksiBatalkan, aksiBuatRtl, aksiBukaKunci, aksiCatatanWaka, aksiProgresRtl, aksiTanggapanRtl, aksiVerifikasiRtl } from "./actions";
import { FormBuatRtl, FormProgresRtl, FormSederhana, FormVerifikasiRtl } from "./panel-detail";

export const metadata = { title: "Detail Supervisi" };

export default async function DetailSupervisi({ params }: { params: Promise<{ id: string }> }) {
  const pengguna = await wajibLogin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const s = await db.supervisi.findUnique({
    where: { id },
    include: {
      jenis: true,
      subjek: { select: { id: true, nama: true } },
      penilai: { select: { id: true, nama: true } },
      pengampu: { include: { mapel: true, rombel: true } },
      jurusan: true,
      instrumen: {
        include: {
          seri: true,
          aspek: {
            orderBy: { urutan: "asc" },
            include: { indikator: { orderBy: { urutan: "asc" }, include: { deskriptor: { orderBy: { skor: "asc" } } } } },
          },
        },
      },
      skor: true,
      hasil: true,
      catatanWaka: { orderBy: { dibuatAt: "asc" } },
      rtl: { orderBy: { id: "asc" }, include: { tanggapan: { orderBy: { dibuatAt: "asc" } } } },
    },
  });

  if (!s || !bolehLihatSupervisi(pengguna, s)) notFound();

  const bolehLihatLog = pengguna.peran.includes("KEPSEK") || (pengguna.peran.includes("WAKA_KURIKULUM") && pengguna.id !== s.subjekId);
  const log = bolehLihatLog ? await db.supervisiLog.findMany({ where: { supervisiId: id }, orderBy: { id: "desc" } }) : [];

  const semuaIdPenulis = [
    ...s.catatanWaka.map((c) => c.penulisId),
    ...s.rtl.flatMap((r) => r.tanggapan.map((t) => t.penulisId)),
    ...log.map((l) => l.aktorId),
  ];
  const namaPengguna = new Map(
    (await db.pengguna.findMany({ where: { id: { in: [...new Set(semuaIdPenulis)] } }, select: { id: true, nama: true } })).map((p) => [p.id, p.nama]),
  );

  const perangkatAjar = s.jenis.kode === "ADMINISTRASI" ? await ambilPerangkatAjarSubjek(s.subjekId, s.semesterId) : [];
  const petaSkor = new Map(s.skor.map((x) => [x.indikatorId, x]));
  const tampilHasil = s.status === "TERKUNCI";
  const adalahPenilai = pengguna.id === s.penilaiId;
  const adalahSubjek = pengguna.id === s.subjekId;
  const bisaBatalkan =
    (s.status === "DIJADWALKAN" || s.status === "DRAF") &&
    !adalahSubjek &&
    ((s.peranSubjek !== "GURU" && pengguna.peran.includes("KEPSEK")) ||
      (s.peranSubjek === "GURU" && (pengguna.peran.includes("WAKA_KURIKULUM") || (pengguna.peran.includes("KAJUR") && s.jurusanId !== null && pengguna.jurusanKajur.includes(s.jurusanId) && adalahPenilai))));

  return (
    <>
      <JudulHalaman
        judul={`${s.jenis.nama} · ${s.subjek.nama}`}
        deskripsi={`${s.instrumen.seri.nama} (v${s.instrumen.versi})${s.pengampu ? ` · ${s.pengampu.mapel.nama} (${s.pengampu.rombel.nama})` : ""}`}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${WARNA_STATUS_SUPERVISI[s.status]}`}>
          {LABEL_STATUS_SUPERVISI[s.status]}
        </span>
        <span className="text-sm text-slate-600">
          Jadwal: {fmtTanggalWita(s.mulai)}, {fmtJamWita(s.mulai)}–{fmtJamWita(s.selesai)} WITA
        </span>
        <span className="text-sm text-slate-600">Penilai: <b>{s.penilai.nama}</b></span>
        {bolehNilaiSupervisi(pengguna, s) && (
          <Link href={`/supervisi/tugas/${s.id}/nilai`} className="tombol min-h-9 px-3 text-xs">
            Buka Form Penilaian
          </Link>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Ringkasan & rincian skor (hanya setelah terkunci) */}
          {tampilHasil && s.hasil ? (
            <>
              <section className="kartu space-y-4">
                <div className="grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 text-center ring-1 ring-slate-200">
                  <div>
                    <div className="text-2xl font-bold text-navy-800">{Number(s.hasil.skorAkhir).toFixed(2)}</div>
                    <div className="text-xs text-slate-500">Skor akhir (/{s.instrumen.skalaMaks})</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-brand-600">{Number(s.hasil.persen).toFixed(1)}%</div>
                    <div className="text-xs text-slate-500">Persentase</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-emerald-700">{s.hasil.kategori}</div>
                    <div className="text-xs text-slate-500">Kategori hasil</div>
                  </div>
                </div>
                {s.hasil.kesimpulan && <div><h3 className="text-xs font-bold text-slate-500 uppercase">Kesimpulan Umum</h3><p className="mt-1 whitespace-pre-wrap text-sm">{s.hasil.kesimpulan}</p></div>}
                {s.hasil.kekuatan && <div><h3 className="text-xs font-bold text-slate-500 uppercase">Kekuatan</h3><p className="mt-1 whitespace-pre-wrap text-sm">{s.hasil.kekuatan}</p></div>}
                {s.hasil.areaPerbaikan && <div><h3 className="text-xs font-bold text-slate-500 uppercase">Area Perbaikan</h3><p className="mt-1 whitespace-pre-wrap text-sm">{s.hasil.areaPerbaikan}</p></div>}
              </section>

              <section className="kartu space-y-4">
                <h2 className="font-semibold text-navy-800">Rincian Penilaian per Aspek</h2>
                {s.instrumen.aspek.map((a) => (
                  <div key={a.id} className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-700">{a.urutan}. {a.nama}</h3>
                    <ul className="space-y-2">
                      {a.indikator.map((ind) => {
                        const isi = petaSkor.get(ind.id);
                        const desk = ind.deskriptor.find((d) => d.skor === isi?.skor)?.uraian;
                        return (
                          <li key={ind.id} className="rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-slate-100">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-medium">{a.urutan}.{ind.urutan} {ind.uraian}</span>
                              <span className="shrink-0 rounded-lg bg-brand-600 px-2.5 py-0.5 text-xs font-bold text-white">
                                Skor {isi?.skor ?? "-"}
                              </span>
                            </div>
                            {desk && <p className="mt-1 text-xs text-slate-600">{desk}</p>}
                            {isi?.catatan && <p className="mt-1.5 rounded-lg bg-white p-2 text-xs text-slate-700 ring-1 ring-slate-200">Catatan penilai: {isi.catatan}</p>}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </section>
            </>
          ) : (
            <section className="kartu text-sm text-slate-600">
              {s.status === "DIBATALKAN"
                ? "Supervisi ini telah dibatalkan."
                : "Hasil penilaian akan tampil di sini setelah penilai menekan Kunci & Kirim."}
            </section>
          )}

          {/* Catatan Waka (append-only, tidak mengubah skor) */}
          {tampilHasil && (s.catatanWaka.length > 0 || bolehBeriCatatanWaka(pengguna, s)) && (
            <section className="kartu space-y-3">
              <h2 className="font-semibold text-navy-800">Catatan Waka Kurikulum</h2>
              {s.catatanWaka.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada catatan dari Waka Kurikulum.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {s.catatanWaka.map((c) => (
                    <li key={c.id} className="rounded-xl bg-brand-50 p-3">
                      <p className="whitespace-pre-wrap text-slate-800">{c.isi}</p>
                      <p className="mt-1 text-xs text-slate-500">{namaPengguna.get(c.penulisId)} · {fmtWita(c.dibuatAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
              {bolehBeriCatatanWaka(pengguna, s) && (
                <FormSederhana
                  aksi={aksiCatatanWaka.bind(null, s.id)}
                  labelField="Tambah catatan Waka (tidak mengubah nilai penilai)"
                  namaField="isi"
                  labelTombol="Simpan catatan Waka"
                  placeholder="Masukan atau catatan penguatan untuk penilai dan guru…"
                />
              )}
            </section>
          )}

          {/* Tindak Lanjut (RTL) */}
          {tampilHasil && (
            <section className="kartu space-y-4">
              <h2 className="font-semibold text-navy-800">Rencana Tindak Lanjut (RTL)</h2>
              {s.rtl.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada rencana tindak lanjut.</p>
              ) : (
                <ul className="space-y-3">
                  {s.rtl.map((r) => (
                    <li key={r.id} className="rounded-2xl border border-slate-200 p-3.5 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_STATUS_RTL[r.status]}`}>
                          {LABEL_STATUS_RTL[r.status]}
                        </span>
                        <span className="text-xs text-slate-500">
                          Tenggat: {fmtTanggalWita(r.tenggat)}
                          {rtlTerlambat(r.status, r.tenggat) && <span className="ml-1.5 font-bold text-rose-600">(Terlambat)</span>}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap font-medium text-slate-800">{r.uraian}</p>

                      {r.tanggapan.length > 0 && (
                        <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-2 text-xs">
                          {r.tanggapan.map((t) => (
                            <li key={t.id} className="rounded-lg bg-slate-50 p-2">
                              <span className="font-semibold">{namaPengguna.get(t.penulisId)}:</span> {t.isi}
                              <span className="ml-1.5 text-slate-400">({fmtWita(t.dibuatAt)})</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {adalahSubjek && r.status !== "TERVERIFIKASI" && (
                        <FormProgresRtl statusSekarang={r.status} aksi={aksiProgresRtl.bind(null, s.id, r.id)} />
                      )}
                      {adalahSubjek && r.status === "SELESAI" && (
                        <div className="mt-2">
                          <FormSederhana
                            aksi={aksiTanggapanRtl.bind(null, s.id, r.id)}
                            labelField="Tambah refleksi tambahan"
                            namaField="isi"
                            labelTombol="Kirim refleksi"
                          />
                        </div>
                      )}
                      {adalahPenilai && r.status === "SELESAI" && (
                        <FormVerifikasiRtl aksi={aksiVerifikasiRtl.bind(null, s.id, r.id)} />
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {adalahPenilai && <FormBuatRtl aksi={aksiBuatRtl.bind(null, s.id)} />}
            </section>
          )}
        </div>

        {/* Kolom samping: Perangkat Ajar, Buka Kunci, Batalkan, Audit Log */}
        <div className="space-y-4">
          {s.jenis.kode === "ADMINISTRASI" && (
            <section className="kartu space-y-3">
              <h2 className="font-semibold text-navy-800">Perangkat Ajar Subjek</h2>
              {perangkatAjar.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada kewajiban perangkat ajar.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {perangkatAjar.map((p) => (
                    <li key={p.kewajibanId} className="space-y-1 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium">{p.jenis} · {p.mapel} ({p.rombel})</span>
                        <LencanaStatus status={p.status} />
                      </div>
                      {p.versiTerkini && (
                        <a href={`/api/berkas/${p.versiTerkini.id}`} className="font-semibold text-brand-600 hover:underline">
                          ⬇ Unduh v{p.versiTerkini.nomorVersi}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {bolehBukaKunci(pengguna, s) && (
            <section className="kartu border-l-4 border-amber-500">
              <h2 className="mb-2 font-semibold text-amber-800">Buka Kunci Penilaian</h2>
              <p className="mb-3 text-xs text-slate-600">
                Membuka kunci mengembalikan penilaian ke status Draf agar penilai dapat memperbaikinya. Alasan tertulis wajib diisi dan dicatat permanen.
              </p>
              <FormSederhana
                aksi={aksiBukaKunci.bind(null, s.id)}
                labelField="Alasan pembukaan kunci (wajib)"
                namaField="alasan"
                labelTombol="Buka Kunci"
                bahaya
              />
            </section>
          )}

          {bisaBatalkan && (
            <section className="kartu">
              <h2 className="mb-2 font-semibold text-slate-700">Batalkan Jadwal</h2>
              <FormSederhana
                aksi={aksiBatalkan.bind(null, s.id)}
                labelField="Alasan pembatalan (wajib)"
                namaField="alasan"
                labelTombol="Batalkan jadwal"
                bahaya
              />
            </section>
          )}

          {bolehLihatLog && (
            <section className="kartu">
              <h2 className="mb-3 font-semibold text-navy-800">Jejak Audit</h2>
              {log.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada log.</p>
              ) : (
                <ol className="space-y-2.5 text-xs">
                  {log.map((l) => (
                    <li key={String(l.id)} className="border-l-2 border-brand-100 pl-2.5">
                      <p className="font-semibold text-slate-800">{l.aksi}</p>
                      <p className="text-slate-500">{namaPengguna.get(l.aktorId)} ({NAMA_PERAN[l.peranAktor]}) · {fmtWita(l.dibuatAt)}</p>
                      {l.alasan && <p className="mt-1 rounded bg-slate-50 p-1.5 text-slate-700">Alasan: {l.alasan}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
