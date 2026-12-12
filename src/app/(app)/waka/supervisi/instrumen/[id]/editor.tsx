"use client";

import { useActionState, useState } from "react";
import type { InputAspek } from "@/modules/supervisi/instrumen";
import type { StatusInstrumenAksi } from "../actions";

export function EditorInstrumen({
  awal, skalaMaks, bisaEdit, simpan, terbitkan,
}: {
  awal: InputAspek[];
  skalaMaks: number;
  bisaEdit: boolean;
  simpan: (s: StatusInstrumenAksi, f: FormData) => Promise<StatusInstrumenAksi>;
  terbitkan: (s: StatusInstrumenAksi, f: FormData) => Promise<StatusInstrumenAksi>;
}) {
  const [aspek, setAspek] = useState<InputAspek[]>(awal);
  const [stSimpan, kirimSimpan, sibukSimpan] = useActionState<StatusInstrumenAksi, FormData>(simpan, {});
  const [stTerbit, kirimTerbit, sibukTerbit] = useActionState<StatusInstrumenAksi, FormData>(terbitkan, {});

  const skorRange = Array.from({ length: skalaMaks }, (_, i) => i + 1);

  const tambahAspek = () =>
    setAspek((prev) => [
      ...prev,
      { nama: "", bobot: 1, indikator: [{ uraian: "", bobot: 1, deskriptor: skorRange.map((skor) => ({ skor, uraian: "" })) }] },
    ]);

  const hapusAspek = (ai: number) => setAspek((prev) => prev.filter((_, i) => i !== ai));

  const ubahAspek = (ai: number, nama: string) =>
    setAspek((prev) => prev.map((a, i) => (i === ai ? { ...a, nama } : a)));

  const tambahIndikator = (ai: number) =>
    setAspek((prev) =>
      prev.map((a, i) =>
        i === ai
          ? { ...a, indikator: [...a.indikator, { uraian: "", bobot: 1, deskriptor: skorRange.map((skor) => ({ skor, uraian: "" })) }] }
          : a,
      ),
    );

  const hapusIndikator = (ai: number, ii: number) =>
    setAspek((prev) => prev.map((a, i) => (i === ai ? { ...a, indikator: a.indikator.filter((_, j) => j !== ii) } : a)));

  const ubahIndikator = (ai: number, ii: number, uraian: string) =>
    setAspek((prev) =>
      prev.map((a, i) => (i === ai ? { ...a, indikator: a.indikator.map((ind, j) => (j === ii ? { ...ind, uraian } : ind)) } : a)),
    );

  const ubahDeskriptor = (ai: number, ii: number, skor: number, uraian: string) =>
    setAspek((prev) =>
      prev.map((a, i) =>
        i === ai
          ? {
              ...a,
              indikator: a.indikator.map((ind, j) => {
                if (j !== ii) return ind;
                const ada = ind.deskriptor.some((d) => d.skor === skor);
                const desk = ada
                  ? ind.deskriptor.map((d) => (d.skor === skor ? { ...d, uraian } : d))
                  : [...ind.deskriptor, { skor, uraian }];
                return { ...ind, deskriptor: desk };
              }),
            }
          : a,
      ),
    );

  return (
    <div className="space-y-4">
      {aspek.map((a, ai) => (
        <section key={ai} className="kartu space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">Aspek {ai + 1}</span>
            {bisaEdit ? (
              <>
                <input
                  value={a.nama}
                  onChange={(e) => ubahAspek(ai, e.target.value)}
                  className="input flex-1"
                  placeholder="Nama aspek penilaian…"
                />
                <button type="button" onClick={() => hapusAspek(ai)} className="tombol-sekunder text-xs text-rose-700">Hapus aspek</button>
              </>
            ) : (
              <h3 className="font-semibold text-navy-800">{a.nama}</h3>
            )}
          </div>

          <div className="space-y-3 pl-2 sm:pl-4">
            {a.indikator.map((ind, ii) => (
              <div key={ii} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">{ai + 1}.{ii + 1}</span>
                  {bisaEdit ? (
                    <>
                      <input
                        value={ind.uraian}
                        onChange={(e) => ubahIndikator(ai, ii, e.target.value)}
                        className="input flex-1"
                        placeholder="Uraian indikator…"
                      />
                      <button type="button" onClick={() => hapusIndikator(ai, ii)} className="tombol-sekunder min-h-9 px-2.5 text-xs text-rose-700">Hapus</button>
                    </>
                  ) : (
                    <p className="text-sm font-medium">{ind.uraian}</p>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {skorRange.map((skor) => {
                    const teks = ind.deskriptor.find((d) => d.skor === skor)?.uraian ?? "";
                    return (
                      <div key={skor} className="text-xs">
                        <span className="mb-1 block font-semibold text-slate-600">Deskriptor skor {skor}</span>
                        {bisaEdit ? (
                          <input
                            value={teks}
                            onChange={(e) => ubahDeskriptor(ai, ii, skor, e.target.value)}
                            className="input min-h-9 text-xs"
                            placeholder={`Kriteria untuk skor ${skor}`}
                          />
                        ) : (
                          <p className="rounded-lg bg-white p-2 text-slate-700 ring-1 ring-slate-200">{teks || "-"}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {bisaEdit && (
              <button type="button" onClick={() => tambahIndikator(ai)} className="tombol-sekunder text-xs">+ Tambah indikator</button>
            )}
          </div>
        </section>
      ))}

      {bisaEdit && (
        <div className="kartu space-y-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={tambahAspek} className="tombol-sekunder">+ Tambah aspek</button>
            <form action={kirimSimpan}>
              <input type="hidden" name="struktur" value={JSON.stringify(aspek)} />
              <button className="tombol" disabled={sibukSimpan}>{sibukSimpan ? "Menyimpan…" : "Simpan draf"}</button>
            </form>
            <form action={kirimTerbit}>
              <button className="tombol bg-emerald-600 hover:bg-emerald-700" disabled={sibukTerbit}>
                {sibukTerbit ? "Menerbitkan…" : "Terbitkan instrumen"}
              </button>
            </form>
          </div>
          <p className="text-xs text-slate-500">Simpan draf terlebih dahulu sebelum menerbitkan. Setelah terbit, isi instrumen terkunci permanen.</p>
          {(stSimpan.galat || stTerbit.galat) && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{stSimpan.galat || stTerbit.galat}</p>
          )}
          {(stSimpan.sukses || stTerbit.sukses) && (
            <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{stSimpan.sukses || stTerbit.sukses}</p>
          )}
        </div>
      )}
    </div>
  );
}
