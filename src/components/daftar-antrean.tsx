import Link from "next/link";
import type { BarisKewajiban } from "@/modules/perangkat-ajar/dashboard";
import { adaTerlambat } from "@/modules/perangkat-ajar/status";
import { LencanaStatus } from "./lencana";

export function DaftarAntrean({ baris, kosong, tampilGuru = true }: { baris: BarisKewajiban[]; kosong: string; tampilGuru?: boolean }) {
  if (baris.length === 0) return <p className="text-sm text-slate-500">{kosong}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {baris.map((b) => (
        <li key={b.id}>
          <Link href={`/dokumen/${b.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2.5 hover:bg-slate-50">
            <div className="min-w-0 text-sm">
              <p className="truncate font-medium">{b.jenis} · {b.mapel}</p>
              <p className="truncate text-xs text-slate-500">{tampilGuru ? `${b.guruNama} · ` : ""}{b.rombel} · tenggat {b.tenggat.toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Makassar" })}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <LencanaStatus status={b.status} />
              {adaTerlambat(b.status, b.tenggat) && <span className="text-xs font-semibold text-rose-600">Terlambat</span>}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
