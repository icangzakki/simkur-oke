"use client";

import { useActionState } from "react";
import type { StatusImporJadwal } from "./actions";

export function FormImporJadwal({
  semesterId, tanggalDefault, aksi,
}: {
  semesterId: number;
  tanggalDefault: string;
  aksi: (s: StatusImporJadwal, f: FormData) => Promise<StatusImporJadwal>;
}) {
  const [s, kirim, menunggu] = useActionState<StatusImporJadwal, FormData>(aksi, {});

  return (
    <div className="space-y-4">
      <form action={kirim} className="space-y-4">
        <input type="hidden" name="semesterId" value={semesterId} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="namaVersi" className="label">Nama versi jadwal</label>
            <input id="namaVersi" name="namaVersi" required className="input" placeholder="Mis. Jadwal Ganjil Revisi 2" />
          </div>
          <div>
            <label htmlFor="berlakuMulai" className="label">Berlaku mulai (WITA)</label>
            <input id="berlakuMulai" name="berlakuMulai" type="date" defaultValue={tanggalDefault} required className="input" />
          </div>
        </div>
        <div>
          <label htmlFor="berkas" className="label">Berkas CSV jadwal</label>
          <input id="berkas" name="berkas" type="file" accept=".csv,text/csv" required className="input py-2" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button name="mode" value="periksa" className="tombol-sekunder" disabled={menunggu}>Periksa dulu</button>
          <button name="mode" value="terapkan" className="tombol" disabled={menunggu}>{menunggu ? "Memproses…" : "Impor versi jadwal"}</button>
        </div>
      </form>

      {s.galatUmum && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{s.galatUmum}</p>}
      {s.hasil && (
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200" aria-live="polite">
          {s.hasil.galat.length > 0 ? (
            <>
              <p className="font-semibold text-rose-700">Ditemukan {s.hasil.galat.length} kesalahan. Jadwal tidak disimpan.</p>
              <div className="mt-2 overflow-x-auto">
                <table className="tabel">
                  <thead><tr><th>Baris</th><th>Kolom</th><th>Pesan</th></tr></thead>
                  <tbody>
                    {s.hasil.galat.map((g, i) => (
                      <tr key={i}><td className="tabular-nums">{g.baris}</td><td>{g.kolom ?? "-"}</td><td>{g.pesan}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="font-semibold text-emerald-700">
              {s.hasil.diterapkan
                ? `Berhasil mengimpor ${s.hasil.jumlahBaris} slot jadwal sebagai versi baru.`
                : `Berkas valid (${s.hasil.jumlahBaris} slot jadwal) dan siap diimpor.`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
