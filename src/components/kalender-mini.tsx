"use client";

import { useState } from "react";

const HARI = ["MG", "SN", "SL", "RB", "KM", "JM", "SB"];
const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function KalenderMini({ hariIniYmd }: { hariIniYmd: string }) {
  const [tahunAwal, bulanAwal, hariAwal] = hariIniYmd.split("-").map(Number);
  const [tahun, setTahun] = useState(tahunAwal);
  const [bulan, setBulan] = useState(bulanAwal - 1); // 0..11

  const awalBulan = new Date(Date.UTC(tahun, bulan, 1));
  const mulaiHari = awalBulan.getUTCDay(); // 0=Minggu..6=Sabtu
  const jumlahHari = new Date(Date.UTC(tahun, bulan + 1, 0)).getUTCDate();

  const sel: (number | null)[] = [
    ...Array.from({ length: mulaiHari }, () => null),
    ...Array.from({ length: jumlahHari }, (_, i) => i + 1),
  ];

  const mundur = () => {
    if (bulan === 0) { setBulan(11); setTahun((t) => t - 1); }
    else setBulan((b) => b - 1);
  };
  const maju = () => {
    if (bulan === 11) { setBulan(0); setTahun((t) => t + 1); }
    else setBulan((b) => b + 1);
  };

  const adalahBulanIni = tahun === tahunAwal && bulan === bulanAwal - 1;

  return (
    <div className="rounded-2xl bg-white p-4 shadow-[0_4px_20px_rgba(91,87,230,0.06)] ring-1 ring-[#eaeaf5]">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-bold text-navy-800">{BULAN[bulan]} {tahun}</span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={mundur}
            aria-label="Bulan sebelumnya"
            className="grid size-7 place-items-center rounded-lg bg-brand-600 text-xs font-bold text-white transition hover:bg-brand-700"
          >
            ←
          </button>
          <button
            type="button"
            onClick={maju}
            aria-label="Bulan berikutnya"
            className="grid size-7 place-items-center rounded-lg bg-brand-600 text-xs font-bold text-white transition hover:bg-brand-700"
          >
            →
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center text-[10px] font-bold text-[#7c82a1]">
        {HARI.map((h) => <div key={h} className="py-1">{h}</div>)}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-y-1 text-center text-xs">
        {sel.map((tgl, idx) => {
          if (tgl === null) return <div key={idx} />;
          const hariIni = adalahBulanIni && tgl === hariAwal;
          const minggu = idx % 7 === 0;
          return (
            <div key={idx} className="grid place-items-center py-0.5">
              <span
                className={`grid size-7 place-items-center rounded-full font-medium tabular-nums ${
                  hariIni
                    ? "bg-aksen font-bold text-white shadow-sm"
                    : minggu
                      ? "text-rose-400"
                      : "text-[#343852]"
                }`}
              >
                {tgl}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between rounded-xl bg-[#f4f5fc] px-3 py-1.5 text-[11px] text-[#5a607f]">
        <span>Zona waktu</span>
        <span className="font-semibold text-brand-600">WITA (UTC+8)</span>
      </div>
    </div>
  );
}
