import type { ModeLaporan, OrientasiKertas } from "@prisma/client";
import type { PengaturanDokumenLengkap } from "./pengaturan";
import { formatTanggalSuratWita } from "./penomoran";

export function esc(nilai: string | number | null | undefined): string {
  if (nilai === null || nilai === undefined) return "";
  return String(nilai)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type KonteksCetak = {
  pengaturan: PengaturanDokumenLengkap;
  logoDataUri: string | null;
  kopGambarDataUri: string | null;
  mode: ModeLaporan;
  nomorResmi: string | null;
  versiRevisi?: number;
  digantikan?: boolean;
  orientasi: OrientasiKertas;
  tanggalSurat: string;
  waktuCetak: string;
  pembuatPeran: string;
  jurusanId?: number | null;
};

export type Penandatangan = {
  jabatanAtas?: string;
  jabatan: string;
  nama: string;
  nip: string;
};

export function renderBlokTtd(tanggalSurat: string, kiri: Penandatangan | null, kanan: Penandatangan, tengahBawah?: Penandatangan): string {
  return `
    <div class="blok-ttd">
      <div class="ttd-baris">
        <div class="ttd-kolom">
          ${kiri ? `
            <div>${esc(kiri.jabatanAtas ?? "Mengetahui,")}</div>
            <div>${esc(kiri.jabatan)}</div>
            <div class="ruang-ttd"></div>
            <div class="ttd-nama">${esc(kiri.nama)}</div>
            <div class="ttd-nip">NIP. ${esc(kiri.nip || "-")}</div>
          ` : ""}
        </div>
        <div class="ttd-kolom">
          <div>${esc(tanggalSurat)}</div>
          <div>${esc(kanan.jabatan)}</div>
          <div class="ruang-ttd"></div>
          <div class="ttd-nama">${esc(kanan.nama)}</div>
          <div class="ttd-nip">NIP. ${esc(kanan.nip || "-")}</div>
        </div>
      </div>
      ${tengahBawah ? `
        <div class="ttd-tengah">
          <div>${esc(tengahBawah.jabatanAtas ?? "Mengetahui,")}</div>
          <div>${esc(tengahBawah.jabatan)}</div>
          <div class="ruang-ttd"></div>
          <div class="ttd-nama">${esc(tengahBawah.nama)}</div>
          <div class="ttd-nip">NIP. ${esc(tengahBawah.nip || "-")}</div>
        </div>
      ` : ""}
    </div>
  `;
}

/** Memilih pasangan penandatangan standar otomatis (Kajur+Waka atau Waka+Kepsek). */
export function blokTtdOtomatis(k: KonteksCetak): string {
  const p = k.pengaturan;
  if (k.pembuatPeran === "KAJUR" && k.jurusanId && p.ttdKajur[k.jurusanId]) {
    const kj = p.ttdKajur[k.jurusanId];
    return renderBlokTtd(
      k.tanggalSurat,
      { jabatanAtas: "Mengetahui,", jabatan: "Wakil Kepala Bidang Kurikulum", nama: p.namaWaka, nip: p.nipWaka },
      { jabatan: "Kepala Program Keahlian", nama: kj.nama, nip: kj.nip },
    );
  }
  return renderBlokTtd(
    k.tanggalSurat,
    { jabatanAtas: "Mengetahui,", jabatan: "Kepala Sekolah", nama: p.namaKepsek, nip: p.nipKepsek },
    { jabatan: "Wakil Kepala Bidang Kurikulum", nama: p.namaWaka, nip: p.nipWaka },
  );
}

export function renderKopSekolah(k: KonteksCetak): string {
  if (k.kopGambarDataUri) {
    return `<div class="kop-gambar"><img src="${k.kopGambarDataUri}" alt="Kop Sekolah" /></div>`;
  }
  const p = k.pengaturan;
  return `
    <div class="kop">
      ${k.logoDataUri ? `<img class="kop-logo" src="${k.logoDataUri}" alt="Logo" />` : ""}
      <div class="kop-teks">
        <div class="kop-nama">${esc(p.namaSekolah)}</div>
        <div class="kop-info">${esc(p.alamat)}</div>
        <div class="kop-info">${esc(p.kontak)}</div>
      </div>
    </div>
  `;
}

export function bungkusHtmlCetak(opsi: {
  judul: string;
  subjudul: string;
  konteks: KonteksCetak;
  isiBody: string;
  sembunyikanTtdDefault?: boolean;
}): string {
  const { konteks: k } = opsi;
  const font = k.pengaturan.fontResmi === "Liberation Sans"
    ? "'Liberation Sans', Arial, Helvetica, sans-serif"
    : "'Liberation Serif', 'Times New Roman', Times, serif";
  const watermark = k.digantikan
    ? `<div class="watermark">DIGANTIKAN</div>`
    : k.mode === "DRAF"
      ? `<div class="watermark">DRAF</div>`
      : "";

  const barisNomor = k.nomorResmi
    ? `<div class="nomor-dok">Nomor: <b>${esc(k.nomorResmi)}</b>${k.versiRevisi && k.versiRevisi > 1 ? ` (Revisi ${k.versiRevisi})` : ""}</div>`
    : `<div class="nomor-dok">Status: <b>DRAF</b> (belum diterbitkan resmi)</div>`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${esc(opsi.judul)}</title>
  <style>
    @page { size: ${k.pengaturan.ukuranKertas === "F4" ? (k.orientasi === "LANDSCAPE" ? "330mm 215mm" : "215mm 330mm") : `A4 ${k.orientasi.toLowerCase()}`}; margin: ${k.pengaturan.marginMm.atas}mm ${k.pengaturan.marginMm.kanan}mm ${k.pengaturan.marginMm.bawah}mm ${k.pengaturan.marginMm.kiri}mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ${font}; font-size: 10.5pt; line-height: 1.45; color: #1a1a1a; background: #fff; }
    .watermark { position: fixed; top: 45%; left: 50%; transform: translate(-50%, -50%) rotate(-32deg); font-size: 86pt; font-weight: 700; color: rgba(180, 30, 50, 0.08); letter-spacing: 10px; pointer-events: none; z-index: 0; }
    .halaman { position: relative; z-index: 1; }
    .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #1a1a1a; padding-bottom: 8px; margin-bottom: 14px; }
    .kop-logo { width: 62px; height: 62px; object-fit: contain; }
    .kop-teks { flex: 1; text-align: center; }
    .kop-nama { font-size: 15pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; }
    .kop-info { font-size: 9.5pt; color: #333; }
    .kop-gambar { border-bottom: 2px solid #1a1a1a; padding-bottom: 6px; margin-bottom: 14px; text-align: center; }
    .kop-gambar img { max-width: 100%; max-height: 105px; object-fit: contain; }
    .judul-dok { text-align: center; margin-bottom: 12px; }
    .judul-dok h1 { margin: 0; font-size: 13pt; font-weight: 700; text-transform: uppercase; }
    .judul-dok .sub { font-size: 10pt; color: #333; margin-top: 2px; }
    .nomor-dok { font-size: 9.5pt; margin-top: 3px; color: #444; }
    h2 { font-size: 11pt; margin: 14px 0 6px; border-bottom: 1px solid #ccc; padding-bottom: 2px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 12px; font-size: 9.5pt; }
    thead { display: table-header-group; }
    tfoot { display: table-footer-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th, td { border: 1px solid #444; padding: 5px 6px; vertical-align: top; text-align: left; }
    th { background: #eceaf8; font-weight: 700; text-align: center; color: #1e1c35; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    td.ctr, th.ctr { text-align: center; }
    .ringkasan-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 8px 0 12px; }
    .kotak-stat { border: 1px solid #bbb; border-radius: 4px; padding: 7px 8px; text-align: center; background: #fafafe; }
    .kotak-stat .angka { font-size: 14pt; font-weight: 700; color: #201e36; }
    .kotak-stat .lbl { font-size: 8.5pt; color: #555; }
    .meta-tabel { border: none; margin: 6px 0 12px; }
    .meta-tabel td { border: none; padding: 2px 6px 2px 0; }
    .catatan-kecil { font-size: 8.5pt; color: #555; font-style: italic; margin-top: 4px; }
    .pindah-halaman { page-break-before: always; break-before: page; }
    .kartu-bagian { break-inside: avoid; page-break-inside: avoid; margin-bottom: 10px; }
    .blok-ttd { break-inside: avoid; page-break-inside: avoid; margin-top: 22px; font-size: 10pt; }
    .ttd-baris { display: flex; justify-content: space-between; gap: 24px; }
    .ttd-kolom { width: 44%; }
    .ttd-tengah { width: 48%; margin: 18px auto 0; text-align: center; }
    .ruang-ttd { height: 56px; }
    .ttd-nama { font-weight: 700; text-decoration: underline; }
    .ttd-nip { font-size: 9pt; color: #333; }
    .lencana { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 8.5pt; font-weight: 700; border: 1px solid #999; }
    .lencana-ok { background: #e8f8f0; border-color: #2e8b57; color: #165e38; }
    .lencana-warn { background: #fff4dc; border-color: #c47d0e; color: #7c4d03; }
    .lencana-err { background: #feeceb; border-color: #c0392b; color: #8c1f16; }
    @media print { .tanpa-cetak { display: none !important; } }
  </style>
</head>
<body>
  ${watermark}
  <div class="halaman">
    ${renderKopSekolah(k)}
    <div class="judul-dok">
      <h1>${esc(opsi.judul)}</h1>
      <div class="sub">${esc(opsi.subjudul)}</div>
      ${barisNomor}
    </div>
    ${opsi.isiBody}
    ${opsi.sembunyikanTtdDefault ? "" : blokTtdOtomatis(k)}
  </div>
</body>
</html>`;
}

export function tanggalSuratSekarang(kota: string, sekarang = new Date()) {
  return formatTanggalSuratWita(kota, sekarang);
}
