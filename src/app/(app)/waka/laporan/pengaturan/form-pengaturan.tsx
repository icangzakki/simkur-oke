"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PengaturanDokumenLengkap } from "@/modules/laporan/pengaturan";

export function FormPengaturanDokumen(props: {
  awal: PengaturanDokumenLengkap;
  jurusans: { id: number; kode: string; nama: string }[];
  contohNomor: string;
}) {
  const router = useRouter();
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const [ttdKajur, setTtdKajur] = useState<Record<number, { nama: string; nip: string }>>(() => {
    const m: Record<number, { nama: string; nip: string }> = {};
    for (const j of props.jurusans) {
      m[j.id] = props.awal.ttdKajur[j.id] ?? { nama: "", nip: "-" };
    }
    return m;
  });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMenyimpan(true);
    setPesan(null);
    try {
      const fd = new FormData(e.currentTarget);
      fd.set("tahunAjaranId", String(props.awal.tahunAjaranId));
      fd.set(
        "ttdKajurJson",
        JSON.stringify(
          props.jurusans.map((j) => ({
            jurusanId: j.id,
            nama: ttdKajur[j.id]?.nama ?? "",
            nip: ttdKajur[j.id]?.nip ?? "-",
          })),
        ),
      );
      const res = await fetch("/api/laporan/pengaturan", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setPesan({ ok: false, teks: json.galat ?? "Gagal menyimpan pengaturan." });
      } else {
        setPesan({ ok: true, teks: "Pengaturan dokumen resmi berhasil disimpan." });
        router.refresh();
      }
    } catch {
      setPesan({ ok: false, teks: "Gagal menghubungi server." });
    } finally {
      setMenyimpan(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 max-w-3xl">
      <section className="kartu space-y-4">
        <h2 className="text-base font-bold text-navy-800">1. Kop Sekolah &amp; Identitas</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#5a5678] sm:col-span-2">
            Nama Sekolah
            <input name="namaSekolah" required defaultValue={props.awal.namaSekolah} className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            Kode Sekolah (untuk penomoran)
            <input name="kodeSekolah" required defaultValue={props.awal.kodeSekolah} className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            Kota Tempat Tanda Tangan
            <input name="kotaTempat" required defaultValue={props.awal.kotaTempat} placeholder="Banjarmasin" className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678] sm:col-span-2">
            Alamat Lengkap
            <input name="alamat" defaultValue={props.awal.alamat} className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678] sm:col-span-2">
            Kontak (Telepon, Email, Situs)
            <input name="kontak" defaultValue={props.awal.kontak} className="masukan mt-1" />
          </label>
        </div>

        <div className="grid gap-3 border-t border-[#f0eef8] pt-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#5a5678]">
              Unggah Logo Sekolah (PNG/JPG, maks. 3 MB)
              <input name="logo" type="file" accept="image/png,image/jpeg" className="masukan mt-1 text-xs" />
            </label>
            {props.awal.logoKunci && (
              <label className="flex items-center gap-2 text-xs text-rose-700">
                <input type="checkbox" name="hapusLogo" value="1" /> Hapus logo saat ini
              </label>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#5a5678]">
              Atau Unggah Gambar Kop Utuh (PNG/JPG, opsional)
              <input name="kopGambar" type="file" accept="image/png,image/jpeg" className="masukan mt-1 text-xs" />
            </label>
            {props.awal.kopGambarKunci && (
              <label className="flex items-center gap-2 text-xs text-rose-700">
                <input type="checkbox" name="hapusKop" value="1" /> Hapus gambar kop saat ini
              </label>
            )}
          </div>
        </div>
      </section>

      <section className="kartu space-y-4">
        <h2 className="text-base font-bold text-navy-800">2. Blok Tanda Tangan</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#5a5678]">
            Nama Kepala Sekolah
            <input name="namaKepsek" required defaultValue={props.awal.namaKepsek} className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            NIP Kepala Sekolah
            <input name="nipKepsek" defaultValue={props.awal.nipKepsek} className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            Nama Waka Kurikulum
            <input name="namaWaka" required defaultValue={props.awal.namaWaka} className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            NIP Waka Kurikulum
            <input name="nipWaka" defaultValue={props.awal.nipWaka} className="masukan mt-1" />
          </label>
        </div>

        {props.jurusans.length > 0 && (
          <div className="space-y-2 border-t border-[#f0eef8] pt-3">
            <div className="text-xs font-bold text-navy-800">Penandatangan Kepala Program Keahlian (Kajur)</div>
            {props.jurusans.map((j) => (
              <div key={j.id} className="grid gap-2 rounded-xl bg-[#f8f7fe] p-3 sm:grid-cols-3">
                <div className="flex items-center text-xs font-bold text-brand-700">
                  {j.kode} — {j.nama}
                </div>
                <input
                  placeholder="Nama Kajur"
                  className="masukan text-xs"
                  value={ttdKajur[j.id]?.nama ?? ""}
                  onChange={(e) => setTtdKajur((s) => ({ ...s, [j.id]: { ...s[j.id], nama: e.target.value } }))}
                />
                <input
                  placeholder="NIP Kajur"
                  className="masukan text-xs"
                  value={ttdKajur[j.id]?.nip ?? "-"}
                  onChange={(e) => setTtdKajur((s) => ({ ...s, [j.id]: { ...s[j.id], nip: e.target.value } }))}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="kartu space-y-4">
        <h2 className="text-base font-bold text-navy-800">3. Penomoran, Kertas, Margin &amp; Font</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#5a5678]">
            Pola Penomoran Otomatis
            <input name="polaNomor" defaultValue={props.awal.polaNomor} className="masukan mt-1 font-mono text-xs" />
            <span className="mt-1 block text-[11px] font-normal text-[#787694]">
              Contoh berikutnya: <b>{props.contohNomor}</b>. Token: {"{urut:3}"}, {"{kode}"}, {"{kode_sekolah}"}, {"{bulan_romawi}"}, {"{tahun}"}.
            </span>
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            Periode Reset Nomor Urut
            <select name="resetNomor" defaultValue={props.awal.resetNomor} className="masukan mt-1">
              <option value="TAHUN">Tahunan (reset tiap Januari)</option>
              <option value="BULAN">Bulanan (reset tiap awal bulan)</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            Ukuran Kertas Default
            <select name="ukuranKertas" defaultValue={props.awal.ukuranKertas} className="masukan mt-1">
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="F4">F4 / Folio (215 × 330 mm)</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            Font Resmi (Terbundel di Server)
            <select name="fontResmi" defaultValue={props.awal.fontResmi} className="masukan mt-1">
              <option value="Liberation Serif">Liberation Serif (Setara Times New Roman)</option>
              <option value="Liberation Sans">Liberation Sans (Setara Arial)</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="block text-xs font-semibold text-[#5a5678]">
            Margin Atas (mm)
            <input name="marginAtas" type="number" min={8} max={40} defaultValue={props.awal.marginMm.atas} className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            Margin Bawah (mm)
            <input name="marginBawah" type="number" min={8} max={40} defaultValue={props.awal.marginMm.bawah} className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            Margin Kiri (mm)
            <input name="marginKiri" type="number" min={8} max={40} defaultValue={props.awal.marginMm.kiri} className="masukan mt-1" />
          </label>
          <label className="block text-xs font-semibold text-[#5a5678]">
            Margin Kanan (mm)
            <input name="marginKanan" type="number" min={8} max={40} defaultValue={props.awal.marginMm.kanan} className="masukan mt-1" />
          </label>
        </div>
      </section>

      {pesan && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            pesan.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {pesan.teks}
        </div>
      )}

      <div className="flex gap-2">
        <button type="submit" disabled={menyimpan} className="tombol">
          {menyimpan ? "Menyimpan..." : "Simpan Pengaturan Dokumen"}
        </button>
      </div>
    </form>
  );
}
