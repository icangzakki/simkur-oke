"use client";

import { useActionState } from "react";
import type { StatusForm } from "./actions";

export function TombolReset({ aksi }: { aksi: () => Promise<StatusForm> }) {
  const [status, kirim, menunggu] = useActionState<StatusForm, FormData>(() => aksi(), {});
  return (
    <form action={kirim} className="space-y-2">
      <button className="tombol-sekunder" disabled={menunggu}>Reset password</button>
      {status.sukses && (
        <div role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {status.sukses}
          {status.passwordBaru && <code className="mt-1 block select-all rounded bg-white px-2 py-1 text-base font-bold">{status.passwordBaru}</code>}
        </div>
      )}
    </form>
  );
}
