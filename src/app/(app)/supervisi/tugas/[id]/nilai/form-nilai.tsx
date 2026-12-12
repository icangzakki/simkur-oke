"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { hitungSkor } from "@/modules/supervisi/hitung";
import type { AmbangKategori } from "@/modules/supervisi/pengaturan";
import type { StatusKunci } from "./actions";

export type AspekForm = {
  id: number;
  urutan: number;
  nama: string;
  bobot: number;
  indikator: {
    id: number;
    urutan: number;
    uraian: string;
    bobot: number;
    deskriptor: { skor: number; uraian: string }[];
  }[];
};

type SkorAwal = Record<number, { skor?: number; catatan: string }>;

export function FormPenilaian({
  supervisiId,
  aspek,
  skalaMaks,
  ambang,
  skorAwal,
  ringkasanAwal,
  aksiKunci,
}: {
  supervisiId: number;
  aspek: AspekForm[];
  skalaMaks: number;
  ambang: AmbangKategori[];
  skorAwal: SkorAwal;
  ringkasanAwal: { kesimpulan: string; kekuatan: string; areaPerbaikan: string };
  aksiKunci: (s: StatusKunci, f: FormData) => Promise<StatusKunci>;
}) {
  const [skor, setSkor] = useState<SkorAwal>(skorAwal);
  const [kesimpulan, setKesimpulan] = useState(ringkasanAwal.kesimpulan);
  const [kekuatan, setKekuatan] = useState(ringkasanAwal.kekuatan);
  const [areaPerbaikan, setAreaPerbaikan] = useState(ringkasanAwal.areaPerbaikan);
  // Langkah 0..aspek.length-1 = aspek; aspek.length = layar ringkasan & Kunci & Kirim
  const [langkah, setLangkah] = useState(0);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [statusSimpan, setStatusSimpan] = useState<string>("Draf siap diisi");
  const [stKunci, kirimKunci, menungguKunci] = useActionState<StatusKunci, FormData>(aksiKunci, {});

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pertama = useRef(true);

  const payload = useMemo(() => {
    const daftar = Object.entries(skor)
      .filter(([, v]) => typeof v.skor === "number")
      .map(([id, v]) => ({ indikatorId: Number(id), skor: v.skor as number, catatan: v.catatan }));
    return { skor: daftar, kesimpulan, kekuatan, areaPerbaikan };
  }, [skor, kesimpulan, kekuatan, areaPerbaikan]);

  useEffect(() => {
    if (pertama.current) {
      pertama.current = false;
      return;
    }
    setStatusSimpan("Menyimpan draf…");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/supervisi/${supervisiId}/draf`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          setStatusSimpan(`Gagal simpan: ${d.galat ?? "coba lagi"}`);
          return;
        }
        const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
        setStatusSimpan(`Tersimpan ${jam} ✓`);
      } catch {
        setStatusSimpan("Koneksi terputus — draf akan dicoba simpan ulang");
      }
    }, 800);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [payload, supervisiId]);

  const hasil = useMemo(() => {
    const peta: Record<number, number | undefined> = {};
    for (const [id, v] of Object.entries(skor)) peta[Number(id)] = v.skor;
    return hitungSkor(aspek, peta, skalaMaks, ambang);
  }, [aspek, skor, skalaMaks, ambang]);

  const skorRange = Array.from({ length: skalaMaks }, (_, i) => i + 1);
  const totalLangkah = aspek.length + 1;
  const aspekAktif = langkah < aspek.length ? aspek[langkah] : null;

  const pilihSkor = (indikatorId: number, nilai: number) =>
    setSkor((prev) => ({ ...prev, [indikatorId]: { skor: nilai, catatan: prev[indikatorId]?.catatan ?? "" } }));

  const ubahCatatan = (indikatorId: number, catatan: string) =>
    setSkor((prev) => ({ ...prev, [indikatorId]: { skor: prev[indikatorId]?.skor, catatan } }));

  return (
    <div className="space-y-4">
      {/* Navigasi aspek & indikator progres */}
      <div className="kartu space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-semibold">
            {aspekAktif ? `Aspek ${langkah + 1} dari ${aspek.length}: ${aspekAktif.nama}` : "Ringkasan & Kunci Penilaian"}
          </span>
          <span aria-live="polite" className="font-medium text-emerald-700">{statusSimpan}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-brand-600 transition-all"
            style={{ width: `${hasil.total ? Math.round((hasil.terisi / hasil.total) * 100) : 0}%` }}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {aspek.map((a, idx) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setLangkah(idx)}
              className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold ${
                langkah === idx ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {idx + 1}. {a.nama.slice(0, 18)}{a.nama.length > 18 ? "…" : ""}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setLangkah(aspek.length)}
            className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold ${
              langkah === aspek.length ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Ringkasan ({hasil.terisi}/{hasil.total})
          </button>
        </div>
      </div>

      {/* Isi aspek aktif */}
      {aspekAktif && (
        <section className="kartu space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-navy-800">{aspekAktif.urutan}. {aspekAktif.nama}</h2>
            <span className="text-xs font-semibold text-slate-500">
              Skor aspek: {hasil.skorPerAspek[aspekAktif.id] ?? "-"}
            </span>
          </div>

          {aspekAktif.indikator.map((ind) => {
            const nilai = skor[ind.id]?.skor;
            const cat = skor[ind.id]?.catatan ?? "";
            const deskAktif = ind.deskriptor.find((d) => d.skor === nilai)?.uraian;
            return (
              <div key={ind.id} className="space-y-2.5 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200">
                <p className="text-sm font-semibold text-slate-800">
                  {aspekAktif.urutan}.{ind.urutan} {ind.uraian}
                </p>
                <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={`Skor ${ind.uraian}`}>
                  {skorRange.map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={nilai === n}
                      onClick={() => pilihSkor(ind.id, n)}
                      className={`min-h-12 rounded-xl text-base font-bold transition ${
                        nilai === n
                          ? "bg-brand-600 text-white shadow"
                          : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-brand-50"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {deskAktif ? (
                  <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-700">
                    <b>Deskriptor skor {nilai}:</b> {deskAktif}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">Ketuk angka skor untuk melihat deskriptor.</p>
                )}
                <div>
                  <label htmlFor={`cat-${ind.id}`} className="mb-1 block text-xs font-medium text-slate-600">
                    Catatan indikator {nilai === 1 ? "(wajib diisi untuk skor 1)" : "(opsional)"}
                  </label>
                  <textarea
                    id={`cat-${ind.id}`}
                    rows={2}
                    value={cat}
                    onChange={(e) => ubahCatatan(ind.id, e.target.value)}
                    className="input text-sm"
                    placeholder="Temuan singkat atau bukti observasi…"
                  />
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Layar ringkasan & Kunci & Kirim */}
      {!aspekAktif && (
        <section className="kartu space-y-4">
          <h2 className="text-lg font-bold text-navy-800">Ringkasan Penilaian</h2>
          <div className="grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 text-center ring-1 ring-slate-200">
            <div>
              <div className="text-2xl font-bold text-navy-800">{hasil.skorAkhir ?? "-"}</div>
              <div className="text-xs text-slate-500">Skor akhir (/{skalaMaks})</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-brand-600">{hasil.persen !== null ? `${hasil.persen}%` : "-"}</div>
              <div className="text-xs text-slate-500">Persentase</div>
            </div>
            <div>
              <div className="text-lg font-bold text-emerald-700">{hasil.kategori ?? "-"}</div>
              <div className="text-xs text-slate-500">Kategori ({hasil.terisi}/{hasil.total} terisi)</div>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="kesimpulan" className="label">Kesimpulan umum</label>
              <textarea id="kesimpulan" rows={3} value={kesimpulan} onChange={(e) => setKesimpulan(e.target.value)} className="input" />
            </div>
            <div>
              <label htmlFor="kekuatan" className="label">Kekuatan yang sudah baik</label>
              <textarea id="kekuatan" rows={2} value={kekuatan} onChange={(e) => setKekuatan(e.target.value)} className="input" />
            </div>
            <div>
              <label htmlFor="areaPerbaikan" className="label">Area perbaikan</label>
              <textarea id="areaPerbaikan" rows={2} value={areaPerbaikan} onChange={(e) => setAreaPerbaikan(e.target.value)} className="input" />
            </div>
          </div>

          {stKunci.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{stKunci.galat}</p>}

          {!konfirmasi ? (
            <button type="button" onClick={() => setKonfirmasi(true)} className="tombol w-full bg-emerald-600 hover:bg-emerald-700">
              Kunci & Kirim Penilaian
            </button>
          ) : (
            <form action={kirimKunci} className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <input type="hidden" name="payload" value={JSON.stringify(payload)} />
              <p className="text-sm font-medium text-amber-900">
                Setelah dikunci, nilai tidak dapat diubah dan hasil akan terlihat oleh subjek supervisi. Pembukaan kunci hanya bisa dilakukan oleh Waka (atau Kepsek) dengan alasan tertulis.
              </p>
              <div className="flex flex-wrap gap-2">
                <button className="tombol bg-emerald-600 hover:bg-emerald-700" disabled={menungguKunci}>
                  {menungguKunci ? "Mengunci…" : "Ya, Kunci & Kirim Sekarang"}
                </button>
                <button type="button" onClick={() => setKonfirmasi(false)} className="tombol-sekunder">Batal</button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Tombol navigasi bawah */}
      <div className="flex justify-between gap-2">
        <button
          type="button"
          disabled={langkah === 0}
          onClick={() => setLangkah((l) => Math.max(0, l - 1))}
          className="tombol-sekunder disabled:opacity-40"
        >
          ← Sebelumnya
        </button>
        {langkah < totalLangkah - 1 && (
          <button
            type="button"
            onClick={() => setLangkah((l) => Math.min(totalLangkah - 1, l + 1))}
            className="tombol"
          >
            {langkah === aspek.length - 1 ? "Ke Ringkasan →" : "Aspek Berikutnya →"}
          </button>
        )}
      </div>
    </div>
  );
}
