"use client";

import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import type { StatusAksi } from "./actions";

type Tombol = { aksi: string; label: string; gaya: "utama" | "bahaya" | "sekunder"; butuhCatatan?: boolean };

export function PanelAksi({ aksi: kirimAksi, tombol }: { aksi: (s: StatusAksi, f: FormData) => Promise<StatusAksi>; tombol: Tombol[] }) {
  const [status, kirim, menunggu] = useActionState<StatusAksi, FormData>(kirimAksi, {});
  const adaCatatan = tombol.some((t) => t.butuhCatatan);
  if (tombol.length === 0) return null;
  const kelas = { utama: "tombol", bahaya: "tombol-bahaya", sekunder: "tombol-sekunder" };
  return (
    <form action={kirim} className="space-y-3">
      {adaCatatan && (
        <div>
          <label htmlFor="catatan" className="label">Catatan (wajib bila mengembalikan untuk revisi)</label>
          <textarea id="catatan" name="catatan" rows={3} className="input" placeholder="Tuliskan catatan yang jelas untuk guru…" />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {tombol.map((t) => (
          <button key={t.aksi} name="aksi" value={t.aksi} className={kelas[t.gaya]} disabled={menunggu}>{t.label}</button>
        ))}
      </div>
      {status.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{status.galat}</p>}
    </form>
  );
}

export function FormUnggah({ kewajibanId, versiBerikut }: { kewajibanId: number; versiBerikut: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pesan, setPesan] = useState<{ jenis: "galat" | "ok"; teks: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    const berkas = input.current?.files?.[0];
    if (!berkas) return setPesan({ jenis: "galat", teks: "Pilih berkas PDF atau DOCX terlebih dahulu." });
    setSibuk(true);
    setPesan(null);
    try {
      const fd = new FormData();
      fd.append("berkas", berkas);
      const res = await fetch(`/api/kewajiban/${kewajibanId}/versi`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setPesan({ jenis: "galat", teks: data.galat ?? "Gagal mengunggah." });
      setPesan({ jenis: "ok", teks: `Versi ${data.versi} tersimpan. Tekan "Ajukan" bila sudah siap.` });
      if (input.current) input.current.value = "";
      router.refresh();
    } catch {
      setPesan({ jenis: "galat", teks: "Koneksi bermasalah. Periksa jaringan lalu coba lagi." });
    } finally {
      setSibuk(false);
    }
  }

  return (
    <form onSubmit={kirim} className="space-y-3">
      <div>
        <label htmlFor="berkas" className="label">Pilih berkas (PDF atau DOCX)</label>
        <input ref={input} id="berkas" type="file" accept=".pdf,.docx" className="input py-2" />
      </div>
      <button className="tombol" disabled={sibuk}>{sibuk ? "Mengunggah…" : `Unggah sebagai versi ${versiBerikut}`}</button>
      {pesan && <p role={pesan.jenis === "galat" ? "alert" : "status"} className={`rounded-xl px-3 py-2 text-sm ${pesan.jenis === "galat" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-800"}`}>{pesan.teks}</p>}
    </form>
  );
}
