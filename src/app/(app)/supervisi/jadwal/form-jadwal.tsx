"use client";

import { useActionState, useMemo, useState } from "react";
import type { StatusJadwal } from "./actions";

export type OpsiJenis = { id: number; nama: string; perluMapelRombel: boolean };
export type OpsiInstrumen = { id: number; nama: string; jenisId: number; peranSasaran: string };
export type OpsiSubjek = { id: string; nama: string; peran: string; labelPeran: string; jurusanIds: number[] };
export type OpsiPenilai = { id: string; nama: string; peran: string[]; jurusanKajur: number[] };
export type OpsiPengampu = { id: number; guruId: string; label: string };

export function FormJadwal({
  semesterId, jenis, instrumen, subjek, penilai, pengampu, aksi,
}: {
  semesterId: number;
  jenis: OpsiJenis[];
  instrumen: OpsiInstrumen[];
  subjek: OpsiSubjek[];
  penilai: OpsiPenilai[];
  pengampu: OpsiPengampu[];
  aksi: (s: StatusJadwal, f: FormData) => Promise<StatusJadwal>;
}) {
  const [s, kirim, menunggu] = useActionState<StatusJadwal, FormData>(aksi, {});
  const [subjekKunci, setSubjekKunci] = useState(subjek[0] ? `${subjek[0].id}|${subjek[0].peran}` : "");
  const [jenisId, setJenisId] = useState<number>(jenis[0]?.id ?? 0);

  const [subjekId, peranSubjek] = subjekKunci.split("|");
  const jenisAktif = jenis.find((j) => j.id === jenisId);

  const instrumenCocok = useMemo(
    () => instrumen.filter((i) => i.jenisId === jenisId && i.peranSasaran === peranSubjek),
    [instrumen, jenisId, peranSubjek],
  );
  const pengampuCocok = useMemo(
    () => pengampu.filter((p) => p.guruId === subjekId),
    [pengampu, subjekId],
  );

  return (
    <form action={kirim} className="space-y-4">
      <input type="hidden" name="semesterId" value={semesterId} />
      <input type="hidden" name="subjekId" value={subjekId ?? ""} />
      <input type="hidden" name="peranSubjek" value={peranSubjek ?? "GURU"} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="label" htmlFor="subjek">Pihak yang disupervisi</label>
          <select id="subjek" value={subjekKunci} onChange={(e) => setSubjekKunci(e.target.value)} className="input" required>
            {subjek.map((o) => (
              <option key={`${o.id}|${o.peran}`} value={`${o.id}|${o.peran}`}>
                {o.nama} ({o.labelPeran})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="jenisId">Jenis supervisi</label>
          <select id="jenisId" name="jenisId" value={jenisId} onChange={(e) => setJenisId(Number(e.target.value))} className="input" required>
            {jenis.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="instrumenId">Instrumen (Terbit)</label>
          <select id="instrumenId" name="instrumenId" className="input" required>
            {instrumenCocok.length === 0 && <option value="">Belum ada instrumen terbit untuk kombinasi ini</option>}
            {instrumenCocok.map((i) => <option key={i.id} value={i.id}>{i.nama}</option>)}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="penilaiId">Penilai</label>
          <select id="penilaiId" name="penilaiId" className="input" required>
            {penilai.filter((p) => p.id !== subjekId).map((p) => (
              <option key={p.id} value={p.id}>{p.nama}</option>
            ))}
          </select>
        </div>

        {peranSubjek === "GURU" && (
          <div>
            <label className="label" htmlFor="pengampuId">
              Mapel & Rombel {jenisAktif?.perluMapelRombel ? "(wajib)" : "(opsional)"}
            </label>
            <select id="pengampuId" name="pengampuId" className="input" required={jenisAktif?.perluMapelRombel}>
              <option value="">{jenisAktif?.perluMapelRombel ? "— Pilih mapel & rombel —" : "Semua / umum"}</option>
              {pengampuCocok.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
        )}

        <div>
          <label className="label" htmlFor="mulai">Mulai (WITA)</label>
          <input id="mulai" name="mulai" type="datetime-local" required className="input" />
        </div>

        <div>
          <label className="label" htmlFor="selesai">Selesai (WITA)</label>
          <input id="selesai" name="selesai" type="datetime-local" required className="input" />
        </div>
      </div>

      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{s.sukses}</p>}
      <button className="tombol" disabled={menunggu || instrumenCocok.length === 0}>
        {menunggu ? "Menyimpan jadwal…" : "+ Buat jadwal supervisi"}
      </button>
    </form>
  );
}
