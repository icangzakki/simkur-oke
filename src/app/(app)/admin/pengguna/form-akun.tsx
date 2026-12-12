"use client";

import { useActionState } from "react";
import type { StatusForm } from "./actions";

type Opsi = { id: number; nama: string };
type Awal = { nama: string; email: string; nip: string; aktif: boolean; peran: string[]; kajurJurusan: number[] };

const PERAN = [
  ["GURU", "Guru"], ["KAJUR", "Kajur"], ["WAKA_KURIKULUM", "Waka Kurikulum"], ["KEPSEK", "Kepala Sekolah"], ["ADMIN", "Admin"],
] as const;

export function FormAkun({
  aksi, jurusan, awal, tampilAktif,
}: {
  aksi: (s: StatusForm, f: FormData) => Promise<StatusForm>;
  jurusan: Opsi[];
  awal?: Awal;
  tampilAktif?: boolean;
}) {
  const [status, kirim, menunggu] = useActionState<StatusForm, FormData>(aksi, {});
  return (
    <form action={kirim} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="nama">Nama lengkap</label><input id="nama" name="nama" required defaultValue={awal?.nama} className="input" /></div>
        <div><label className="label" htmlFor="email">Email (untuk login)</label><input id="email" name="email" type="email" required defaultValue={awal?.email} className="input" /></div>
        <div><label className="label" htmlFor="nip">NIP (opsional)</label><input id="nip" name="nip" inputMode="numeric" defaultValue={awal?.nip} className="input" /></div>
      </div>
      <fieldset>
        <legend className="label">Peran (boleh lebih dari satu)</legend>
        <div className="flex flex-wrap gap-2">
          {PERAN.map(([k, n]) => (
            <label key={k} className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3 text-sm ring-1 ring-slate-200">
              <input type="checkbox" name="peran" value={k} defaultChecked={awal?.peran.includes(k)} />{n}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">Jurusan yang dipimpin (khusus peran Kajur)</legend>
        <div className="flex flex-wrap gap-2">
          {jurusan.map((j) => (
            <label key={j.id} className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3 text-sm ring-1 ring-slate-200">
              <input type="checkbox" name="kajur_jurusan" value={j.id} defaultChecked={awal?.kajurJurusan.includes(j.id)} />{j.nama}
            </label>
          ))}
        </div>
      </fieldset>
      {tampilAktif && (
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={awal?.aktif} /> Akun aktif</label>
      )}
      {status.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{status.galat}</p>}
      {status.sukses && (
        <div role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {status.sukses}
          {status.passwordBaru && <code className="mt-1 block select-all rounded bg-white px-2 py-1 text-base font-bold">{status.passwordBaru}</code>}
        </div>
      )}
      <button className="tombol" disabled={menunggu}>{menunggu ? "Menyimpan…" : "Simpan"}</button>
    </form>
  );
}
