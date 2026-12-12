"use client";

import { useActionState } from "react";
import { jalankanImpor, type StatusImpor } from "./actions";

type Info = { kode: string; judul: string; urutan: number; petunjuk: string; kolom: string[] };

export function FormImpor({ jenisAwal, daftar }: { jenisAwal: string; daftar: Info[] }) {
  const [s, kirim, menunggu] = useActionState<StatusImpor, FormData>(jalankanImpor, {});

  return (
    <div className="space-y-4">
      <form action={kirim} className="kartu space-y-4">
        <div>
          <label htmlFor="jenis" className="label">Jenis data</label>
          <select id="jenis" name="jenis" defaultValue={jenisAwal} className="input">
            {daftar.map((d) => <option key={d.kode} value={d.kode}>{d.urutan}. {d.judul}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="berkas" className="label">Berkas CSV</label>
          <input id="berkas" name="berkas" type="file" accept=".csv,text/csv" required className="input py-2" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button name="mode" value="periksa" className="tombol-sekunder" disabled={menunggu}>Periksa dulu</button>
          <button name="mode" value="terapkan" className="tombol" disabled={menunggu}>{menunggu ? "Memproses…" : "Impor sekarang"}</button>
        </div>
        <p className="text-xs text-slate-500">Impor bersifat semua-atau-tidak-sama-sekali: bila ada satu baris salah, tidak ada data yang disimpan.</p>
      </form>

      {s.galatUmum && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{s.galatUmum}</p>}

      {s.hasil && (
        <section className="kartu" aria-live="polite">
          {s.hasil.galat.length > 0 ? (
            <>
              <h2 className="font-semibold text-rose-700">Ada {s.hasil.galat.length} masalah. Tidak ada data yang disimpan.</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="tabel">
                  <thead><tr><th>Baris</th><th>Kolom</th><th>Masalah</th></tr></thead>
                  <tbody>
                    {s.hasil.galat.map((g, i) => (
                      <tr key={i}><td className="tabular-nums">{g.baris}</td><td>{g.kolom ?? "-"}</td><td>{g.pesan}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-slate-500">Nomor baris sesuai nomor baris di Excel (baris 1 adalah judul kolom).</p>
            </>
          ) : (
            <>
              <h2 className="font-semibold text-emerald-700">
                {s.hasil.diterapkan ? "Impor berhasil." : "Berkas valid dan siap diimpor."}
              </h2>
              <p className="mt-1 text-sm">{s.hasil.jumlahBaris} baris · {s.hasil.dibuat} baru · {s.hasil.diperbarui} diperbarui</p>
              {s.hasil.passwordBaru.length > 0 && (
                <div className="mt-3 rounded-xl bg-amber-50 p-3">
                  <p className="text-sm font-semibold text-amber-800">Password sementara (hanya tampil sekali, salin sekarang):</p>
                  <div className="mt-2 overflow-x-auto">
                    <table className="tabel">
                      <thead><tr><th>Nama</th><th>Email</th><th>Password</th></tr></thead>
                      <tbody>
                        {s.hasil.passwordBaru.map((p) => (
                          <tr key={p.email}><td>{p.nama}</td><td>{p.email}</td><td><code className="select-all font-bold">{p.password}</code></td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-xs text-amber-700">Guru wajib mengganti password saat login pertama.</p>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
