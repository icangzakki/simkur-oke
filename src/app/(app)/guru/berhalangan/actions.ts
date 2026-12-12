"use server";

import { revalidatePath } from "next/cache";
import { wajibPeran } from "@/server/session";
import { batalkanBerhalanganJam } from "@/modules/jurnal/berhalangan";

export async function aksiBatalkanJamGuru(jamId: number) {
  const guru = await wajibPeran("GURU");
  await batalkanBerhalanganJam(guru, jamId, "Dibatalkan oleh guru yang bersangkutan");
  revalidatePath("/guru/berhalangan");
}
