"use client";

import { useActionState } from "react";
import type { PengaturanSupervisi } from "@/modules/supervisi/pengaturan";
import type { StatusPengaturan } from "./actions";

export function FormPengaturan({
  awal, aksi,
}: {
  awal: PengaturanSupervisi;
  aksi: (s: StatusPengaturan, f: FormData) => Promise<StatusPengaturan>;
}) {
  const [s, kirim, menunggu] = useActionState<StatusPengaturan, FormData>(aksi, {});
  return (
    <form action={kirim} className="space-y-5">
      <div className="space-y-3">
        <label className="flex min-h-11 items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input type="checkbox" name="wakaBolehMenilaiGuru" defaultChecked={awal.wakaBolehMenilaiGuru} className="mt-1" />
          <span><b>Izinkan Waka menilai guru</b><br /><span className="text-xs text-slate-500">Bila aktif, Waka dapat ditugaskan sebagai penilai guru (termasuk Kajur sebagai guru).</span></span>
        </label>
        <label className="flex min-h-11 items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input type="checkbox" name="wakaBolehUbahNilai" defaultChecked={awal.wakaBolehUbahNilai} className="mt-1" />
          <span><b>Izinkan Waka mengubah skor penilai secara langsung</b><br /><span className="text-xs text-slate-500">Bawaan: nonaktif agar penilai bertanggung jawab penuh atas nilainya dan Waka hanya memberi catatan (atau membuka kunci bila perlu revisi oleh penilai).</span></span>
        </label>
      </div>

      <div className="max-w-xs">
        <label className="label" htmlFor="skalaDefault">Skala penilaian bawaan (1–N)</label>
        <input id="skalaDefault" name="skalaDefault" type="number" min={2} max={10} defaultValue={awal.skalaDefault} className="input" />
      </div>

      <div>
        <h3 className="label">Ambang batas kategori hasil (%)</h3>
        <p className="mb-2 text-xs text-slate-500">Perubahan ambang hanya berlaku untuk penilaian yang dikunci sesudahnya; hasil lama dibekukan.</p>
        <div className="space-y-2">
          {awal.ambangKategori.map((a, i) => (
            <div key={i} className="grid grid-cols-[1fr_7rem] gap-2">
              <input name="kat_nama" defaultValue={a.nama} required className="input" placeholder="Nama kategori" />
              <input name="kat_min" type="number" min={0} max={100} defaultValue={a.min} required className="input" placeholder="Min %" />
            </div>
          ))}
        </div>
      </div>

      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{s.sukses}</p>}
      <button className="tombol" disabled={menunggu}>{menunggu ? "Menyimpan…" : "Simpan pengaturan"}</button>
    </form>
  );
}
