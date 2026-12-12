"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { FormatLaporan } from "@prisma/client";

type Opsi = { id: number | string; label: string };
type StatusJob = {
  id: string;
  status: "MENUNGGU" | "DIPROSES" | "SIAP" | "GAGAL";
  format: FormatLaporan;
  mode: "DRAF" | "TERBIT";
  namaBerkas?: string | null;
  galat?: string | null;
  laporanTerbit?: { id: string; nomorResmi: string; versiRevisi: number; status: string } | null;
};

export function PanelLaporan(props: {
  kodeLaporan: string;
  formatDidukung: FormatLaporan[];
  bisaTerbit: boolean;
  parameterAktif: ("semester" | "bulan" | "jurusan" | "guru" | "supervisi")[];
  semesterDefault: number | null;
  bulanDefault: string;
  semesters: Opsi[];
  jurusans: Opsi[];
  gurus: Opsi[];
  supervisis: Opsi[];
  cakupanTeks: string;
}) {
  const [semesterId, setSemesterId] = useState<string>(props.semesterDefault ? String(props.semesterDefault) : "");
  const [bulan, setBulan] = useState<string>(
    props.kodeLaporan === "JUR_PENGGANTI" || props.kodeLaporan === "JUR_ABSENSI" ? props.bulanDefault : "",
  );
  const [jurusanId, setJurusanId] = useState<string>("");
  const [guruId, setGuruId] = useState<string>("");
  const [supervisiId, setSupervisiId] = useState<string>(props.supervisis[0] ? String(props.supervisis[0].id) : "");

  const [htmlPratinjau, setHtmlPratinjau] = useState<string | null>(null);
  const [memuatPratinjau, setMemuatPratinjau] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const [jobAktif, setJobAktif] = useState<StatusJob | null>(null);
  const [mengirimJob, setMengirimJob] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  function kumpulParameter() {
    return {
      semesterId: semesterId ? Number(semesterId) : null,
      bulan: bulan.trim() || null,
      jurusanId: jurusanId ? Number(jurusanId) : null,
      guruId: guruId || null,
      supervisiId: supervisiId ? Number(supervisiId) : null,
    };
  }

  async function muatPratinjau() {
    setGalat(null);
    setMemuatPratinjau(true);
    try {
      const res = await fetch("/api/laporan/pratinjau", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kodeLaporan: props.kodeLaporan, parameter: kumpulParameter() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setGalat(json.galat ?? "Gagal memuat pratinjau.");
        setHtmlPratinjau(null);
      } else {
        setHtmlPratinjau(json.html);
      }
    } catch {
      setGalat("Gagal menghubungi server. Periksa koneksi Anda.");
    } finally {
      setMemuatPratinjau(false);
    }
  }

  async function buatDokumen(format: FormatLaporan, mode: "DRAF" | "TERBIT") {
    if (mode === "TERBIT") {
      const yakin = window.confirm(
        "Terbitkan dokumen resmi? Sistem akan membekukan data saat ini, memberi nomor dokumen resmi, dan menyimpannya ke arsip permanen.",
      );
      if (!yakin) return;
    }

    setGalat(null);
    setMengirimJob(true);
    try {
      const res = await fetch("/api/laporan/buat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kodeLaporan: props.kodeLaporan,
          format,
          mode,
          parameter: kumpulParameter(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setGalat(json.galat ?? "Gagal memulai pembuatan dokumen.");
      } else {
        setJobAktif({ id: json.pekerjaanId, status: "MENUNGGU", format, mode });
      }
    } catch {
      setGalat("Gagal menghubungi server.");
    } finally {
      setMengirimJob(false);
    }
  }

  // Polling ringan status pembuatan dokumen di latar belakang
  useEffect(() => {
    if (!jobAktif || jobAktif.status === "SIAP" || jobAktif.status === "GAGAL") return;
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/laporan/pekerjaan/${jobAktif.id}`);
        if (!res.ok) return;
        const data = (await res.json()) as StatusJob;
        setJobAktif(data);
      } catch {
        // tunggu siklus polling berikutnya
      }
    }, 1200);
    return () => clearInterval(t);
  }, [jobAktif]);

  function cetakIframe() {
    iframeRef.current?.contentWindow?.print();
  }

  const tautanUnduh =
    jobAktif?.status === "SIAP"
      ? jobAktif.laporanTerbit
        ? `/api/laporan/terbit/${jobAktif.laporanTerbit.id}/pdf`
        : `/api/laporan/pekerjaan/${jobAktif.id}/unduh`
      : null;

  return (
    <div className="space-y-5">
      <section className="kartu space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-navy-800">Parameter Laporan</h2>
          <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">{props.cakupanTeks}</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {props.parameterAktif.includes("semester") && (
            <label className="block text-xs font-semibold text-[#5a5678]">
              Semester
              <select className="masukan mt-1" value={semesterId} onChange={(e) => setSemesterId(e.target.value)}>
                {props.semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {props.parameterAktif.includes("bulan") && (
            <label className="block text-xs font-semibold text-[#5a5678]">
              Bulan (kosongkan = 1 semester)
              <input type="month" className="masukan mt-1" value={bulan} onChange={(e) => setBulan(e.target.value)} />
            </label>
          )}

          {props.parameterAktif.includes("jurusan") && props.jurusans.length > 0 && (
            <label className="block text-xs font-semibold text-[#5a5678]">
              Jurusan
              <select className="masukan mt-1" value={jurusanId} onChange={(e) => setJurusanId(e.target.value)}>
                <option value="">Semua jurusan sesuai akses</option>
                {props.jurusans.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {props.parameterAktif.includes("guru") && props.gurus.length > 0 && (
            <label className="block text-xs font-semibold text-[#5a5678]">
              Guru (opsional)
              <select className="masukan mt-1" value={guruId} onChange={(e) => setGuruId(e.target.value)}>
                <option value="">Semua guru sesuai cakupan</option>
                {props.gurus.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {props.parameterAktif.includes("supervisi") && (
            <label className="block text-xs font-semibold text-[#5a5678] sm:col-span-2">
              Sesi Supervisi Terkunci
              <select className="masukan mt-1" value={supervisiId} onChange={(e) => setSupervisiId(e.target.value)}>
                {props.supervisis.length === 0 ? (
                  <option value="">Belum ada hasil supervisi terkunci</option>
                ) : (
                  props.supervisis.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))
                )}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={muatPratinjau} disabled={memuatPratinjau} className="tombol-sekunder">
            {memuatPratinjau ? "Memuat pratinjau..." : "Pratinjau Dokumen"}
          </button>

          {props.formatDidukung.includes("PDF") && (
            <button type="button" onClick={() => buatDokumen("PDF", "DRAF")} disabled={mengirimJob} className="tombol">
              Unduh PDF (Draf)
            </button>
          )}

          {props.formatDidukung.includes("XLSX") && (
            <button type="button" onClick={() => buatDokumen("XLSX", "DRAF")} disabled={mengirimJob} className="tombol-sekunder">
              Unduh Excel (.xlsx)
            </button>
          )}

          {props.bisaTerbit && (
            <button
              type="button"
              onClick={() => buatDokumen("PDF", "TERBIT")}
              disabled={mengirimJob}
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              Terbitkan Resmi (PDF)
            </button>
          )}

          {htmlPratinjau && (
            <button type="button" onClick={cetakIframe} className="tombol-sekunder">
              Cetak Langsung
            </button>
          )}
        </div>

        {galat && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{galat}</div>}

        {jobAktif && (
          <div className="rounded-2xl border border-[#e3e0f2] bg-[#f8f7fe] p-4 text-sm">
            {jobAktif.status === "MENUNGGU" || jobAktif.status === "DIPROSES" ? (
              <div className="flex items-center gap-2 text-brand-700">
                <span className="inline-block size-2.5 animate-pulse rounded-full bg-brand-600" />
                <span>
                  {jobAktif.status === "MENUNGGU" ? "Menunggu antrean..." : "Sedang merender dokumen di server..."} ({jobAktif.mode} · {jobAktif.format})
                </span>
              </div>
            ) : jobAktif.status === "SIAP" && tautanUnduh ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-emerald-700">
                    Dokumen siap diunduh{jobAktif.laporanTerbit ? ` · No. ${jobAktif.laporanTerbit.nomorResmi} (Rev. ${jobAktif.laporanTerbit.versiRevisi})` : " (DRAF)"}
                  </div>
                  <div className="text-xs text-[#6b6887]">{jobAktif.namaBerkas}</div>
                </div>
                <div className="flex gap-2">
                  <a href={tautanUnduh} className="tombol">
                    Unduh {jobAktif.format}
                  </a>
                  <Link href="/laporan/riwayat" className="tombol-sekunder">
                    Lihat Arsip
                  </Link>
                </div>
              </div>
            ) : (
              <div className="text-rose-700">Gagal membuat dokumen: {jobAktif.galat ?? "Terjadi kesalahan."}</div>
            )}
          </div>
        )}
      </section>

      {htmlPratinjau && (
        <section className="kartu space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-navy-800">Pratinjau Cetak (DRAF)</h2>
            <button type="button" onClick={cetakIframe} className="tombol-sekunder text-xs">
              Cetak dari Browser
            </button>
          </div>
          <iframe
            ref={iframeRef}
            title="Pratinjau Laporan"
            srcDoc={htmlPratinjau}
            sandbox="allow-modals allow-same-origin"
            className="h-[72vh] w-full rounded-xl border border-[#dcd8ee] bg-white"
          />
        </section>
      )}
    </div>
  );
}
