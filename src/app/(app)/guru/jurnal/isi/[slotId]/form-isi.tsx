"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { LABEL_KATEGORI_KENDALA } from "@/modules/jurnal/status";
import type { StatusKirimJurnal } from "./actions";

type Awal = {
  terlaksana: boolean;
  kategoriTidakTerlaksana: string;
  alasanTidakTerlaksana: string;
  materi: string;
  ringkasan: string;
  hadir: number;
  sakit: number;
  izin: number;
  alfa: number;
  namaTidakHadir: string;
  kendala: string;
  kewajibanId: string;
};

type OpsiPerangkat = { id: number; label: string };

function Penghitung({ label, nama, nilai, ubah }: { label: string; nama: string; nilai: number; ubah: (v: number) => void }) {
  return (
    <div className="rounded-xl bg-slate-50 p-2 text-center ring-1 ring-slate-200">
      <div className="text-xs font-semibold text-slate-600">{label}</div>
      <div className="mt-1 flex items-center justify-center gap-1">
        <button type="button" onClick={() => ubah(Math.max(0, nilai - 1))} className="grid size-9 place-items-center rounded-lg bg-white text-lg font-bold ring-1 ring-slate-300" aria-label={`Kurangi ${label}`}>−</button>
        <input
          name={nama}
          type="number"
          min={0}
          max={200}
          value={nilai}
          onChange={(e) => ubah(Math.max(0, Number(e.target.value) || 0))}
          className="h-9 w-12 rounded-lg border border-slate-300 bg-white text-center text-sm font-bold tabular-nums"
        />
        <button type="button" onClick={() => ubah(nilai + 1)} className="grid size-9 place-items-center rounded-lg bg-white text-lg font-bold ring-1 ring-slate-300" aria-label={`Tambah ${label}`}>+</button>
      </div>
    </div>
  );
}

export function FormIsiJurnal({
  tanggal, jadwalSlotId, awal, perangkatAjar, aksi,
}: {
  tanggal: string;
  jadwalSlotId: number;
  awal: Awal;
  perangkatAjar: OpsiPerangkat[];
  aksi: (s: StatusKirimJurnal, f: FormData) => Promise<StatusKirimJurnal>;
}) {
  const [terlaksana, setTerlaksana] = useState(awal.terlaksana);
  const [kategori, setKategori] = useState(awal.kategoriTidakTerlaksana || "KEGIATAN_SEKOLAH");
  const [alasan, setAlasan] = useState(awal.alasanTidakTerlaksana);
  const [materi, setMateri] = useState(awal.materi);
  const [ringkasan, setRingkasan] = useState(awal.ringkasan);
  const [hadir, setHadir] = useState(awal.hadir);
  const [sakit, setSakit] = useState(awal.sakit);
  const [izin, setIzin] = useState(awal.izin);
  const [alfa, setAlfa] = useState(awal.alfa);
  const [namaTidakHadir, setNamaTidakHadir] = useState(awal.namaTidakHadir);
  const [kendala, setKendala] = useState(awal.kendala);
  const [kewajibanId, setKewajibanId] = useState(awal.kewajibanId);
  const [statusDraf, setStatusDraf] = useState("Siap diisi");
  const [st, kirim, menunggu] = useActionState<StatusKirimJurnal, FormData>(aksi, {});

  const pertama = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const drafPayload = useMemo(() => ({
    tanggal, jadwalSlotId, terlaksana,
    kategoriTidakTerlaksana: terlaksana ? null : kategori,
    alasanTidakTerlaksana: terlaksana ? null : alasan,
    materi: terlaksana ? materi : null,
    ringkasan: terlaksana ? ringkasan : null,
    hadir: terlaksana ? hadir : 0,
    sakit: terlaksana ? sakit : 0,
    izin: terlaksana ? izin : 0,
    alfa: terlaksana ? alfa : 0,
    namaTidakHadir: terlaksana ? namaTidakHadir : null,
    kendala,
    kewajibanId: kewajibanId ? Number(kewajibanId) : null,
  }), [tanggal, jadwalSlotId, terlaksana, kategori, alasan, materi, ringkasan, hadir, sakit, izin, alfa, namaTidakHadir, kendala, kewajibanId]);

  useEffect(() => {
    if (pertama.current) {
      pertama.current = false;
      return;
    }
    setStatusDraf("Menyimpan draf…");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/jurnal/draf", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(drafPayload),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          setStatusDraf(d.galat ?? "Gagal simpan draf");
          return;
        }
        const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
        setStatusDraf(`Draf tersimpan ${jam} ✓`);
      } catch {
        setStatusDraf("Offline — akan disimpan saat terkirim");
      }
    }, 800);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [drafPayload]);

  return (
    <form action={kirim} className="kartu space-y-4">
      <input type="hidden" name="tanggal" value={tanggal} />
      <input type="hidden" name="jadwalSlotId" value={jadwalSlotId} />
      <input type="hidden" name="terlaksana" value={terlaksana ? "true" : "false"} />

      {/* Saklar cepat Terlaksana / Tidak terlaksana */}
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Status keterlaksanaan">
        <button
          type="button"
          onClick={() => setTerlaksana(true)}
          className={`min-h-11 rounded-xl text-sm font-semibold transition ${terlaksana ? "bg-emerald-600 text-white shadow" : "bg-slate-100 text-slate-700"}`}
        >
          ✓ Terlaksana
        </button>
        <button
          type="button"
          onClick={() => setTerlaksana(false)}
          className={`min-h-11 rounded-xl text-sm font-semibold transition ${!terlaksana ? "bg-rose-600 text-white shadow" : "bg-slate-100 text-slate-700"}`}
        >
          ✕ Tidak Terlaksana
        </button>
      </div>

      {terlaksana ? (
        <>
          <div>
            <label htmlFor="materi" className="label">Materi / Topik *</label>
            <input id="materi" name="materi" required value={materi} onChange={(e) => setMateri(e.target.value)} className="input" placeholder="Mis. Konfigurasi VLAN & Trunking" />
          </div>
          <div>
            <label htmlFor="ringkasan" className="label">Ringkasan Kegiatan *</label>
            <textarea id="ringkasan" name="ringkasan" required rows={2} value={ringkasan} onChange={(e) => setRingkasan(e.target.value)} className="input" placeholder="Praktik kelompok di lab, latihan soal, diskusi…" />
          </div>
          <div>
            <span className="label">Kehadiran Siswa (ketuk −/+ atau ketik)</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Penghitung label="Hadir" nama="hadir" nilai={hadir} ubah={setHadir} />
              <Penghitung label="Sakit" nama="sakit" nilai={sakit} ubah={setSakit} />
              <Penghitung label="Izin" nama="izin" nilai={izin} ubah={setIzin} />
              <Penghitung label="Alfa" nama="alfa" nilai={alfa} ubah={setAlfa} />
            </div>
          </div>
          <details className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">Opsional: nama siswa tidak hadir, kendala & tautan Perangkat Ajar</summary>
            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor="namaTidakHadir" className="label">Nama siswa tidak hadir (opsional)</label>
                <input id="namaTidakHadir" name="namaTidakHadir" value={namaTidakHadir} onChange={(e) => setNamaTidakHadir(e.target.value)} className="input" placeholder="Mis. Ahmad (S), Budi (A)" />
              </div>
              <div>
                <label htmlFor="kendala" className="label">Catatan kendala (opsional)</label>
                <textarea id="kendala" name="kendala" rows={2} value={kendala} onChange={(e) => setKendala(e.target.value)} className="input" placeholder="Kendala kelas, perangkat, atau siswa…" />
              </div>
              {perangkatAjar.length > 0 && (
                <div>
                  <label htmlFor="kewajibanId" className="label">Tautkan Perangkat Ajar saya (opsional)</label>
                  <select id="kewajibanId" name="kewajibanId" value={kewajibanId} onChange={(e) => setKewajibanId(e.target.value)} className="input">
                    <option value="">— Tidak ditautkan —</option>
                    {perangkatAjar.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </div>
              )}
            </div>
          </details>
        </>
      ) : (
        <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5">
          <div>
            <label htmlFor="kategoriTidakTerlaksana" className="label">Kategori alasan tidak terlaksana *</label>
            <select id="kategoriTidakTerlaksana" name="kategoriTidakTerlaksana" value={kategori} onChange={(e) => setKategori(e.target.value)} className="input">
              {Object.entries(LABEL_KATEGORI_KENDALA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="alasanTidakTerlaksana" className="label">Uraian alasan *</label>
            <textarea id="alasanTidakTerlaksana" name="alasanTidakTerlaksana" required rows={3} value={alasan} onChange={(e) => setAlasan(e.target.value)} className="input" placeholder="Jelaskan alasan singkat pembelajaran tidak terlaksana…" />
          </div>
        </div>
      )}

      {st.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{st.galat}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span aria-live="polite" className="text-xs font-medium text-emerald-700">{statusDraf}</span>
        <button className="tombol w-full sm:w-auto" disabled={menunggu}>
          {menunggu ? "Mengirim…" : "Kirim Jurnal"}
        </button>
      </div>
    </form>
  );
}
