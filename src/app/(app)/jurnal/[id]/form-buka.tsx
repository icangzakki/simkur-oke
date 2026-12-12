"use client";

import { useActionState } from "react";
import type { StatusBukaJurnal } from "./actions";

export function FormBukaJurnal({ aksi }: { aksi: (s: StatusBukaJurnal, f: FormData) => Promise<StatusBukaJurnal> }) {
  const [s, kirim, menunggu] = useActionState<StatusBukaJurnal, FormData>(aksi, {});
  return (
    <form action={kirim} className="space-y-3">
      <div>
        <label htmlFor="alasan" className="label">Alasan pembukaan kunci (wajib)</label>
        <textarea id="alasan" name="alasan" rows={2} required className="input" placeholder="Mis. Guru salah memasukkan jumlah siswa hadir" />
      </div>
      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{s.sukses}</p>}
      <button className="tombol-bahaya" disabled={menunggu}>{menunggu ? "Membuka…" : "Buka Kunci Jurnal (24 jam)"}</button>
    </form>
  );
}
