"use client";

import { useActionState } from "react";
import { gantiPassword, type StatusGanti } from "./actions";

export function FormGanti() {
  const [status, aksi, menunggu] = useActionState<StatusGanti, FormData>(gantiPassword, {});
  return (
    <form action={aksi} className="space-y-4">
      <div><label htmlFor="lama" className="label">Password saat ini</label><input id="lama" name="lama" type="password" autoComplete="current-password" required className="input" /></div>
      <div><label htmlFor="baru" className="label">Password baru (min. 10 karakter)</label><input id="baru" name="baru" type="password" autoComplete="new-password" required minLength={10} className="input" /></div>
      <div><label htmlFor="ulangi" className="label">Ulangi password baru</label><input id="ulangi" name="ulangi" type="password" autoComplete="new-password" required className="input" /></div>
      {status.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{status.galat}</p>}
      <button className="tombol w-full" disabled={menunggu}>{menunggu ? "Menyimpan…" : "Simpan password"}</button>
    </form>
  );
}
