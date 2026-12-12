"use client";

import { useActionState } from "react";
import type { StatusKalender } from "./actions";

export function FormKalender({ semesterId, aksi }: { semesterId: number; aksi: (s: StatusKalender, f: FormData) => Promise<StatusKalender> }) {
  const [s, kirim, menunggu] = useActionState<StatusKalender, FormData>(aksi, {});
  return (
    <form action={kirim} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="semesterId" value={semesterId} />
      <div>
        <label htmlFor="tanggal" className="label">Tanggal (WITA)</label>
        <input id="tanggal" name="tanggal" type="date" required className="input" />
      </div>
      <div>
        <label htmlFor="jenis" className="label">Status hari</label>
        <select id="jenis" name="jenis" className="input">
          <option value="LIBUR">Hari Libur</option>
          <option value="TANPA_KBM">Tanpa KBM (Ujian / Kegiatan Sekolah)</option>
          <option value="EFEKTIF">Hari Efektif (paksa efektif)</option>
        </select>
      </div>
      <div>
        <label htmlFor="keterangan" className="label">Keterangan</label>
        <input id="keterangan" name="keterangan" className="input" placeholder="Mis. PTS / Hari Kemerdekaan" />
      </div>
      <div className="flex items-end">
        <button className="tombol w-full" disabled={menunggu}>{menunggu ? "Menyimpan…" : "Simpan tanggal"}</button>
      </div>
      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-2 lg:col-span-4">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 sm:col-span-2 lg:col-span-4">{s.sukses}</p>}
    </form>
  );
}
