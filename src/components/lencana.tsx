import type { StatusKewajiban } from "@prisma/client";
import { LABEL_STATUS, WARNA_STATUS } from "@/modules/perangkat-ajar/status";

export function LencanaStatus({ status }: { status: StatusKewajiban }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_STATUS[status]}`}>{LABEL_STATUS[status]}</span>;
}

export function BarProgres({ persen, warna = "bg-brand-600" }: { persen: number; warna?: string }) {
  const p = Math.max(0, Math.min(100, Math.round(persen)));
  return (
    <div className="flex items-center gap-2.5" role="img" aria-label={`${p} persen`}>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#ecebfe]">
        <div className={`h-full rounded-full transition-all ${warna}`} style={{ width: `${p}%` }} />
      </div>
      <span className="w-10 text-right text-xs font-semibold tabular-nums text-[#5a607f]">{p}%</span>
    </div>
  );
}
