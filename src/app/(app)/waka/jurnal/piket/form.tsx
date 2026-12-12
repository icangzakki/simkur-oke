"use client";

import { useActionState } from "react";
import type { StatusPiket } from "./actions";

export function FormPiket({
  tanggalDefault, guru, aksi,
}: {
  tanggalDefault: string;
  guru: { id: string; nama: string }[];
  aksi: (s: StatusPiket, f: FormData) => Promise<StatusPiket>;
}) {
  const [s, kirim, menunggu] = useActionState<StatusPiket, FormData>(aksi, {});
  return (
    <form action={kirim} className="grid gap-3 sm:grid-cols-3">
      <div>
        <label htmlFor="tanggal" className="label">Tanggal bertugas (WITA)</label>
        <input id="tanggal" name="tanggal" type="date" defaultValue={tanggalDefault} required className="input" />
      </div>
      <div>
        <label htmlFor="penggunaId" className="label">Guru Piket</label>
        <select id="penggunaId" name="penggunaId" className="input" required>
          {guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
        </select>
      </div>
      <div className="flex items-end">
        <button className="tombol w-full" disabled={menunggu}>{menunggu ? "Menyimpan…" : "+ Tetapkan Piket"}</button>
      </div>
      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-3">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 sm:col-span-3">{s.sukses}</p>}
    </form>
  );
}
