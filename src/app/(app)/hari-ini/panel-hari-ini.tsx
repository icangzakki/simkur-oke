"use client";

import { useActionState } from "react";
import type { KandidatPengganti } from "@/modules/jurnal/berhalangan";
import { LABEL_KATEGORI_BERHALANGAN } from "@/modules/jurnal/status";
import type { StatusHariIni } from "./actions";

export function PanelPilihPengganti({
  kandidat, aksiTetapkan, aksiTanpa,
}: {
  kandidat: KandidatPengganti[];
  aksiTetapkan: (s: StatusHariIni, f: FormData) => Promise<StatusHariIni>;
  aksiTanpa: (s: StatusHariIni, f: FormData) => Promise<StatusHariIni>;
}) {
  const [stTetap, kirimTetap, sibukTetap] = useActionState<StatusHariIni, FormData>(aksiTetapkan, {});
  const [stTanpa, kirimTanpa, sibukTanpa] = useActionState<StatusHariIni, FormData>(aksiTanpa, {});

  return (
    <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <form action={kirimTetap} className="flex flex-col gap-2 sm:flex-row">
        <select name="guruPenggantiId" className="input flex-1 text-xs" required>
          <option value="">
            {kandidat.length === 0 ? "Tidak ada guru kosong pada jam ini" : `— Pilih guru kosong (${kandidat.length} tersedia) —`}
          </option>
          {kandidat.map((k) => (
            <option key={k.guruId} value={k.guruId}>
              {k.nama}{k.serumpun ? ` ★ ${k.serumpun}` : ""}{k.jurusanKode ? ` [${k.jurusanKode}]` : ""} · Pengganti bulan ini: {k.jamPenggantiBulanIni} jam
            </option>
          ))}
        </select>
        <button className="tombol min-h-10 shrink-0 px-3 text-xs" disabled={sibukTetap || kandidat.length === 0}>
          {sibukTetap ? "Menetapkan…" : "Tetapkan Pengganti"}
        </button>
      </form>
      <form action={kirimTanpa} className="flex flex-wrap items-center gap-2">
        <input name="catatan" className="input min-h-9 flex-1 text-xs" placeholder="Catatan tugas mandiri (opsional)" />
        <button className="tombol-sekunder min-h-9 px-3 text-xs" disabled={sibukTanpa}>Tanpa Pengganti (Tugas Mandiri)</button>
      </form>
      {(stTetap.galat || stTanpa.galat) && <p role="alert" className="text-xs text-rose-700">{stTetap.galat || stTanpa.galat}</p>}
      {(stTetap.sukses || stTanpa.sukses) && <p role="status" className="text-xs text-emerald-700">{stTetap.sukses || stTanpa.sukses}</p>}
    </div>
  );
}

export function FormCatatMendadak({
  tanggal, guru, adalahWaka, aksi,
}: {
  tanggal: string;
  guru: { id: string; nama: string }[];
  adalahWaka: boolean;
  aksi: (s: StatusHariIni, f: FormData) => Promise<StatusHariIni>;
}) {
  const [s, kirim, menunggu] = useActionState<StatusHariIni, FormData>(aksi, {});
  return (
    <form action={kirim} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="tanggal" value={tanggal} />
      <div>
        <label htmlFor="m-guru" className="label">Guru berhalangan</label>
        <select id="m-guru" name="guruId" required className="input">
          {guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="m-kat" className="label">Kategori</label>
        <select id="m-kat" name="kategori" className="input">
          {Object.entries(LABEL_KATEGORI_BERHALANGAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="m-tugas" className="label">Tugas / titipan untuk siswa</label>
        <input id="m-tugas" name="tugasSiswa" className="input" placeholder="Opsional" />
      </div>
      {adalahWaka && (
        <div>
          <label htmlFor="m-uraian" className="label">Uraian (sensitif, opsional)</label>
          <input id="m-uraian" name="uraian" className="input" placeholder="Hanya terlihat Waka/Kepsek" />
        </div>
      )}
      <div className="sm:col-span-2 lg:col-span-4">
        <button className="tombol" disabled={menunggu}>{menunggu ? "Mencatat…" : "+ Catat Berhalangan Mendadak"}</button>
      </div>
      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-2 lg:col-span-4">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 sm:col-span-2 lg:col-span-4">{s.sukses}</p>}
    </form>
  );
}
