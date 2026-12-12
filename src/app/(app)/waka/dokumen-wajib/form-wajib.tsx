"use client";

import { useActionState } from "react";
import type { StatusWajib } from "./actions";

type Baris = { id: number; nama: string; tenggat: string };

export function FormWajib({ aksi, baris }: { aksi: (s: StatusWajib, f: FormData) => Promise<StatusWajib>; baris: Baris[] }) {
  const [s, kirim, menunggu] = useActionState<StatusWajib, FormData>(aksi, {});
  return (
    <form action={kirim} className="space-y-4">
      <ul className="divide-y divide-slate-100">
        {baris.map((b) => (
          <li key={b.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor={`t${b.id}`} className="text-sm font-medium">{b.nama}</label>
            <input id={`t${b.id}`} name={`tenggat_${b.id}`} type="datetime-local" defaultValue={b.tenggat} className="input sm:w-64" />
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-500">Isi tenggat untuk menetapkan dokumen sebagai wajib. Kosongkan untuk tidak mewajibkan. Waktu dalam WITA.</p>
      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{s.sukses}</p>}
      <button className="tombol" disabled={menunggu}>{menunggu ? "Menyimpan…" : "Simpan dan buat kewajiban guru"}</button>
    </form>
  );
}
