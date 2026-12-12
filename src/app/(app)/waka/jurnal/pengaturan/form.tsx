"use client";

import { useActionState } from "react";
import { NAMA_HARI } from "@/lib/wita";
import type { PengaturanJurnal } from "@/modules/jurnal/pengaturan";
import type { StatusPengaturanJurnal } from "./actions";

export function FormPengaturanJurnal({
  awal, aksi,
}: {
  awal: PengaturanJurnal;
  aksi: (s: StatusPengaturanJurnal, f: FormData) => Promise<StatusPengaturanJurnal>;
}) {
  const [s, kirim, menunggu] = useActionState<StatusPengaturanJurnal, FormData>(aksi, {});
  return (
    <form action={kirim} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="batasIsiHariEfektif" className="label">Batas pengisian jurnal (+ hari efektif)</label>
          <input id="batasIsiHariEfektif" name="batasIsiHariEfektif" type="number" min={0} max={14} defaultValue={awal.batasIsiHariEfektif} className="input" />
          <p className="mt-1 text-xs text-slate-500">Bawaan: 2 (akhir hari H + 2 hari efektif WITA). Lewat batas ditandai Terlambat, tidak ditolak.</p>
        </div>
        <div>
          <label htmlFor="jendelaEditMenit" className="label">Jendela edit setelah kirim (menit)</label>
          <input id="jendelaEditMenit" name="jendelaEditMenit" type="number" min={0} max={1440} defaultValue={awal.jendelaEditMenit} className="input" />
          <p className="mt-1 text-xs text-slate-500">Bawaan: 120 menit (2 jam). Sesudahnya terkunci dan hanya Waka yang dapat membuka.</p>
        </div>
      </div>

      <fieldset>
        <legend className="label">Hari sekolah reguler (selain catatan kalender khusus)</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6].map((h) => (
            <label key={h} className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3 text-sm ring-1 ring-slate-200">
              <input type="checkbox" name="hari" value={h} defaultChecked={awal.hariSekolah.includes(h)} />
              {NAMA_HARI[h]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex min-h-11 items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
        <input type="checkbox" name="piketBolehTetapkanPengganti" defaultChecked={awal.piketBolehTetapkanPengganti} className="mt-1" />
        <span>
          <b>Izinkan Guru Piket menetapkan guru pengganti pada hari bertugasnya</b>
          <br />
          <span className="text-xs text-slate-500">Guru Piket tetap tidak dapat melihat uraian alasan atau lampiran ketidakhadiran.</span>
        </span>
      </label>

      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{s.sukses}</p>}
      <button className="tombol" disabled={menunggu}>{menunggu ? "Menyimpan…" : "Simpan pengaturan"}</button>
    </form>
  );
}
