"use client";

import { useActionState } from "react";
import { masuk, type StatusMasuk } from "./actions";

export function FormMasuk() {
  const [status, aksi, menunggu] = useActionState<StatusMasuk, FormData>(masuk, {});
  return (
    <form action={aksi} className="space-y-4">
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="input" />
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      {status.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{status.galat}</p>}
      <button className="tombol w-full" disabled={menunggu}>{menunggu ? "Memeriksa…" : "Masuk"}</button>
    </form>
  );
}
