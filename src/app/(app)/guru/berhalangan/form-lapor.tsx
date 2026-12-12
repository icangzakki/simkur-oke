"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LABEL_KATEGORI_BERHALANGAN } from "@/modules/jurnal/status";

export function FormLaporBerhalangan({ tanggalDefault }: { tanggalDefault: string }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSibuk(true);
    setPesan(null);
    try {
      const fd = new FormData(e.currentTarget);
      const res = await fetch("/api/berhalangan", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setPesan({ ok: false, teks: data.galat ?? "Gagal mengirim laporan." });
      setPesan({ ok: true, teks: `Laporan terkirim (${data.jumlahJam} jam pelajaran terdampak masuk antrean pengaturan pengganti).` });
      e.currentTarget.reset();
      router.refresh();
    } catch {
      setPesan({ ok: false, teks: "Koneksi bermasalah. Coba lagi." });
    } finally {
      setSibuk(false);
    }
  }

  return (
    <form onSubmit={kirim} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="tanggalMulai" className="label">Tanggal mulai (WITA)</label>
          <input id="tanggalMulai" name="tanggalMulai" type="date" defaultValue={tanggalDefault} required className="input" />
        </div>
        <div>
          <label htmlFor="tanggalSelesai" className="label">Tanggal selesai (WITA)</label>
          <input id="tanggalSelesai" name="tanggalSelesai" type="date" defaultValue={tanggalDefault} required className="input" />
        </div>
        <div>
          <label htmlFor="kategori" className="label">Kategori</label>
          <select id="kategori" name="kategori" className="input">
            {Object.entries(LABEL_KATEGORI_BERHALANGAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="tugasSiswa" className="label">Tugas / materi titipan untuk siswa (dibaca guru pengganti & piket)</label>
        <textarea id="tugasSiswa" name="tugasSiswa" rows={2} className="input" placeholder="Mis. Kerjakan latihan LKS Bab 3 halaman 24 secara berkelompok" />
      </div>

      <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 space-y-3">
        <p className="text-xs font-semibold text-slate-600">
          🔒 Privasi terjaga: uraian alasan & lampiran HANYA dapat dilihat oleh Anda, Waka Kurikulum, dan Kepala Sekolah (tidak terlihat oleh Kajur, Piket, maupun Admin).
        </p>
        <div>
          <label htmlFor="uraian" className="label">Uraian alasan (opsional, sensitif)</label>
          <textarea id="uraian" name="uraian" rows={2} className="input" placeholder="Penjelasan singkat alasan ketidakhadiran…" />
        </div>
        <div>
          <label htmlFor="lampiran" className="label">Lampiran surat dokter / surat tugas (opsional, PDF/JPG/PNG maks 5 MB)</label>
          <input id="lampiran" name="lampiran" type="file" accept=".pdf,.jpg,.jpeg,.png" className="input py-2" />
        </div>
      </div>

      {pesan && (
        <p role={pesan.ok ? "status" : "alert"} className={`rounded-xl px-3 py-2 text-sm ${pesan.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
          {pesan.teks}
        </p>
      )}
      <button className="tombol" disabled={sibuk}>{sibuk ? "Mengirim…" : "Kirim Laporan Berhalangan"}</button>
    </form>
  );
}
