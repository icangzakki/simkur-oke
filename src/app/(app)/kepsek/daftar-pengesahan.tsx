"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { StatusMassal } from "./actions";

type Item = { id: number; jenis: string; mapel: string; guruNama: string; rombel: string; tenggat: string };

export function DaftarPengesahan({ items, aksi }: { items: Item[]; aksi: (s: StatusMassal, f: FormData) => Promise<StatusMassal> }) {
  const [dipilih, setDipilih] = useState<number[]>([]);
  const [status, kirim, menunggu] = useActionState<StatusMassal, FormData>(aksi, {});

  if (items.length === 0) return <p className="text-sm text-slate-500">Tidak ada dokumen menunggu pengesahan.</p>;

  const semuaDipilih = dipilih.length === items.length;
  const toggleSemua = () => setDipilih(semuaDipilih ? [] : items.map((i) => i.id));
  const toggleSatu = (id: number) => setDipilih((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <form action={kirim} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={semuaDipilih} onChange={toggleSemua} />
          Pilih semua ({items.length})
        </label>
        <button className="tombol" disabled={menunggu || dipilih.length === 0}>
          {menunggu ? "Mengesahkan…" : `Sahkan terpilih (${dipilih.length})`}
        </button>
      </div>
      {status.galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{status.galat}</p>}
      {status.sukses && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{status.sukses}</p>}
      <ul className="divide-y divide-slate-100">
        {items.map((b) => (
          <li key={b.id} className="flex items-center gap-3 py-2.5">
            <input type="checkbox" name="id" value={b.id} checked={dipilih.includes(b.id)} onChange={() => toggleSatu(b.id)} aria-label={`Pilih ${b.jenis} ${b.mapel} ${b.guruNama}`} className="size-4 shrink-0" />
            <Link href={`/dokumen/${b.id}`} className="min-w-0 flex-1 text-sm hover:underline">
              <p className="truncate font-medium">{b.jenis} · {b.mapel}</p>
              <p className="truncate text-xs text-slate-500">{b.guruNama} · {b.rombel} · tenggat {b.tenggat}</p>
            </Link>
            <Link href={`/dokumen/${b.id}`} className="tombol-sekunder shrink-0 text-xs">Periksa</Link>
          </li>
        ))}
      </ul>
    </form>
  );
}
