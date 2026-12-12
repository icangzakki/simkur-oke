import type { KodePeran } from "@prisma/client";

const URUTAN: [KodePeran, string][] = [
  ["KEPSEK", "/kepsek"],
  ["WAKA_KURIKULUM", "/waka"],
  ["KAJUR", "/kajur"],
  ["GURU", "/guru"],
  ["ADMIN", "/admin"],
];

export function berandaUntuk(peran: KodePeran[]) {
  return URUTAN.find(([k]) => peran.includes(k))?.[1] ?? "/403";
}
