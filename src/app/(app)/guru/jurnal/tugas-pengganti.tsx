"use client";

import { useActionState, useState } from "react";
import type { StatusRespons } from "./actions";

export function KartuTugasPengganti({
  label, tugasSiswa, aksi,
}: {
  label: string;
  tugasSiswa: string | null;
  aksi: (s: StatusRespons, f: FormData) => Promise<StatusRespons>;
}) {
  const [tolakMode, setTolakMode] = useState(false);
  const [s, kirim, menunggu] = useActionState<StatusRespons, FormData>(aksi, {});

  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-sm">
      <p className="font-semibold text-amber-900">{label}</p>
      {tugasSiswa && <p className="mt-1 whitespace-pre-wrap text-xs text-amber-900/90"><b>Titipan tugas:</b> {tugasSiswa}</p>}
      <form action={kirim} className="mt-3 space-y-2">
        {tolakMode && (
          <input name="alasanTolak" required className="input text-xs" placeholder="Tuliskan alasan menolak (wajib)…" />
        )}
        <div className="flex flex-wrap gap-2">
          <button name="keputusan" value="TERIMA" className="tombol min-h-10 bg-emerald-600 px-3 text-xs hover:bg-emerald-700" disabled={menunggu}>
            ✓ Konfirmasi Bersedia
          </button>
          {!tolakMode ? (
            <button type="button" onClick={() => setTolakMode(true)} className="tombol-sekunder min-h-10 px-3 text-xs text-rose-700">
              Tolak
            </button>
          ) : (
            <button name="keputusan" value="TOLAK" className="tombol-bahaya min-h-10 px-3 text-xs" disabled={menunggu}>
              Kirim Penolakan
            </button>
          )}
        </div>
        {s.galat && <p role="alert" className="text-xs text-rose-700">{s.galat}</p>}
      </form>
    </div>
  );
}
