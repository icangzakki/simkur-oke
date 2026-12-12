"use client";

import { useActionState } from "react";
import type { StatusInstrumenAksi } from "./actions";

type Opsi = { id: number; nama: string };

export function FormBuatInstrumen({
  aksi, jenis, tahunAjaran, skalaDefault,
}: {
  aksi: (s: StatusInstrumenAksi, f: FormData) => Promise<StatusInstrumenAksi>;
  jenis: Opsi[];
  tahunAjaran: Opsi[];
  skalaDefault: number;
}) {
  const [s, kirim, menunggu] = useActionState<StatusInstrumenAksi, FormData>(aksi, {});
  return (
    <form action={kirim} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="nama">Nama seri instrumen</label>
        <input id="nama" name="nama" required className="input" placeholder="Mis. Observasi Kelas Praktik Bengkel" />
      </div>
      <div>
        <label className="label" htmlFor="jenisId">Jenis supervisi</label>
        <select id="jenisId" name="jenisId" className="input">{jenis.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}</select>
      </div>
      <div>
        <label className="label" htmlFor="peranSasaran">Sasaran</label>
        <select id="peranSasaran" name="peranSasaran" className="input">
          <option value="GURU">Guru</option>
          <option value="KAJUR">Kajur</option>
          <option value="WAKA_KURIKULUM">Waka Kurikulum</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="tahunAjaranId">Tahun ajaran</label>
        <select id="tahunAjaranId" name="tahunAjaranId" className="input">{tahunAjaran.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
      </div>
      <div>
        <label className="label" htmlFor="skalaMaks">Skala maks (1–N)</label>
        <input id="skalaMaks" name="skalaMaks" type="number" min={2} max={10} defaultValue={skalaDefault} className="input" />
      </div>
      <div className="flex items-end sm:col-span-2 lg:col-span-4">
        <button className="tombol" disabled={menunggu}>{menunggu ? "Membuat…" : "+ Buat instrumen draf"}</button>
      </div>
      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-2 lg:col-span-5">{s.galat}</p>}
    </form>
  );
}
