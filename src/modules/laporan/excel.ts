import type ExcelJS from "exceljs";

/**
 * Mencegah formula injection (CSV/Excel injection): teks yang diawali =, +, -, @, tab, CR
 * diberi prefiks kutip tunggal agar tidak pernah dieksekusi sebagai rumus oleh Excel.
 */
export function selAman(nilai: string | number | boolean | Date | null | undefined): string | number | Date {
  if (nilai === null || nilai === undefined) return "";
  if (typeof nilai === "number") return Number.isFinite(nilai) ? nilai : 0;
  if (nilai instanceof Date) return nilai;
  if (typeof nilai === "boolean") return nilai ? "Ya" : "Tidak";
  const s = String(nilai);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

export type KolomExcel = { header: string; width: number; numFmt?: string };

export function buatLembarTabel(
  wb: ExcelJS.Workbook,
  opsi: {
    namaSheet: string;
    judul: string;
    subjudul: string;
    kolom: KolomExcel[];
    baris: (string | number | boolean | Date | null | undefined)[][];
    catatanBawah?: string;
  },
) {
  const ws = wb.addWorksheet(opsi.namaSheet.slice(0, 31).replace(/[\\/*?:[\]]/g, " "));
  const jumlahKolom = Math.max(1, opsi.kolom.length);

  // Baris 1: Judul
  ws.mergeCells(1, 1, 1, jumlahKolom);
  const cJudul = ws.getCell(1, 1);
  cJudul.value = selAman(opsi.judul);
  cJudul.font = { name: "Arial", size: 13, bold: true, color: { argb: "FF1E1C35" } };
  cJudul.alignment = { vertical: "middle", horizontal: "left" };
  ws.getRow(1).height = 24;

  // Baris 2: Subjudul / filter
  ws.mergeCells(2, 1, 2, jumlahKolom);
  const cSub = ws.getCell(2, 1);
  cSub.value = selAman(opsi.subjudul);
  cSub.font = { name: "Arial", size: 10, italic: true, color: { argb: "FF555555" } };
  ws.getRow(2).height = 18;

  // Baris 4: Header tabel
  const headerRow = ws.getRow(4);
  opsi.kolom.forEach((k, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = selAman(k.header);
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5648A2" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFD9D9E8" } },
      bottom: { style: "thin", color: { argb: "FFD9D9E8" } },
      left: { style: "thin", color: { argb: "FFD9D9E8" } },
      right: { style: "thin", color: { argb: "FFD9D9E8" } },
    };
    ws.getColumn(idx + 1).width = k.width;
  });
  headerRow.height = 24;

  // Isi baris
  opsi.baris.forEach((b, rIdx) => {
    const row = ws.getRow(5 + rIdx);
    b.forEach((val, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = selAman(val);
      cell.font = { name: "Arial", size: 10 };
      cell.alignment = { vertical: "top", wrapText: true };
      const fmt = opsi.kolom[cIdx]?.numFmt;
      if (fmt) cell.numFmt = fmt;
      cell.border = {
        top: { style: "thin", color: { argb: "FFEAEAF2" } },
        bottom: { style: "thin", color: { argb: "FFEAEAF2" } },
        left: { style: "thin", color: { argb: "FFEAEAF2" } },
        right: { style: "thin", color: { argb: "FFEAEAF2" } },
      };
    });
  });

  // AutoFilter & Freeze Header
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, 4 + opsi.baris.length), column: jumlahKolom } };
  ws.views = [{ state: "frozen", ySplit: 4 }];

  if (opsi.catatanBawah) {
    const r = 6 + opsi.baris.length;
    ws.mergeCells(r, 1, r, jumlahKolom);
    const c = ws.getCell(r, 1);
    c.value = selAman(opsi.catatanBawah);
    c.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF666666" } };
  }
  return ws;
}

export async function renderWorkbookKeBuffer(isi: (wb: ExcelJS.Workbook) => void): Promise<Buffer> {
  const Excel = (await import("exceljs")).default;
  const wb = new Excel.Workbook();
  wb.creator = "SIMKUR SMK";
  wb.created = new Date();
  isi(wb);
  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}
