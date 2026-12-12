"use client";

import { useActionState } from "react";
import type { StatusDetail } from "./actions";

export function FormSederhana({
  aksi, labelTombol, labelField, namaField, placeholder, tipe = "textarea", bahaya,
}: {
  aksi: (s: StatusDetail, f: FormData) => Promise<StatusDetail>;
  labelTombol: string;
  labelField: string;
  namaField: string;
  placeholder?: string;
  tipe?: "textarea" | "text";
  bahaya?: boolean;
}) {
  const [s, kirim, menunggu] = useActionState<StatusDetail, FormData>(aksi, {});
  return (
    <form action={kirim} className="space-y-2.5">
      <div>
        <label className="label">{labelField}</label>
        {tipe === "textarea" ? (
          <textarea name={namaField} rows={2} required className="input" placeholder={placeholder} />
        ) : (
          <input name={namaField} required className="input" placeholder={placeholder} />
        )}
      </div>
      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{s.sukses}</p>}
      <button className={bahaya ? "tombol-bahaya" : "tombol"} disabled={menunggu}>
        {menunggu ? "Memproses…" : labelTombol}
      </button>
    </form>
  );
}

export function FormBuatRtl({ aksi }: { aksi: (s: StatusDetail, f: FormData) => Promise<StatusDetail> }) {
  const [s, kirim, menunggu] = useActionState<StatusDetail, FormData>(aksi, {});
  return (
    <form action={kirim} className="space-y-3">
      <div>
        <label className="label" htmlFor="rtl-uraian">Uraian rencana tindak lanjut</label>
        <textarea id="rtl-uraian" name="uraian" rows={2} required className="input" placeholder="Langkah perbaikan konkret yang harus dilakukan…" />
      </div>
      <div className="max-w-xs">
        <label className="label" htmlFor="rtl-tenggat">Tenggat</label>
        <input id="rtl-tenggat" name="tenggat" type="date" required className="input" />
      </div>
      {s.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{s.galat}</p>}
      {s.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{s.sukses}</p>}
      <button className="tombol" disabled={menunggu}>{menunggu ? "Menyimpan…" : "+ Tambah Rencana Tindak Lanjut"}</button>
    </form>
  );
}

export function FormProgresRtl({
  statusSekarang, aksi,
}: {
  statusSekarang: string;
  aksi: (s: StatusDetail, f: FormData) => Promise<StatusDetail>;
}) {
  const [s, kirim, menunggu] = useActionState<StatusDetail, FormData>(aksi, {});
  return (
    <form action={kirim} className="mt-2 space-y-2 rounded-xl bg-slate-50 p-3">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">Tanggapan / refleksi progres (opsional)</label>
        <textarea name="tanggapan" rows={2} className="input text-xs" placeholder="Jelaskan langkah yang sudah dilaksanakan…" />
      </div>
      <div className="flex flex-wrap gap-2">
        {statusSekarang === "DIRENCANAKAN" && (
          <button name="status" value="BERJALAN" className="tombol-sekunder min-h-9 px-3 text-xs" disabled={menunggu}>
            Tandai Sedang Berjalan
          </button>
        )}
        {(statusSekarang === "DIRENCANAKAN" || statusSekarang === "BERJALAN") && (
          <button name="status" value="SELESAI" className="tombol min-h-9 px-3 text-xs" disabled={menunggu}>
            Laporkan Selesai
          </button>
        )}
      </div>
      {s.galat && <p role="alert" className="text-xs text-rose-700">{s.galat}</p>}
      {s.sukses && <p role="status" className="text-xs text-emerald-700">{s.sukses}</p>}
    </form>
  );
}

export function FormVerifikasiRtl({ aksi }: { aksi: (s: StatusDetail, f: FormData) => Promise<StatusDetail> }) {
  const [s, kirim, menunggu] = useActionState<StatusDetail, FormData>(aksi, {});
  return (
    <form action={kirim} className="mt-2 space-y-2 rounded-xl bg-amber-50 p-3">
      <div>
        <label className="mb-1 block text-xs font-medium text-amber-900">Catatan verifikasi (wajib bila dikembalikan)</label>
        <textarea name="catatan" rows={2} className="input text-xs" placeholder="Catatan penilai…" />
      </div>
      <div className="flex flex-wrap gap-2">
        <button name="keputusan" value="TERIMA" className="tombol min-h-9 bg-emerald-600 px-3 text-xs hover:bg-emerald-700" disabled={menunggu}>
          Verifikasi Selesai
        </button>
        <button name="keputusan" value="KEMBALIKAN" className="tombol-bahaya min-h-9 px-3 text-xs" disabled={menunggu}>
          Kembalikan ke Berjalan
        </button>
      </div>
      {s.galat && <p role="alert" className="text-xs text-rose-700">{s.galat}</p>}
      {s.sukses && <p role="status" className="text-xs text-emerald-700">{s.sukses}</p>}
    </form>
  );
}
