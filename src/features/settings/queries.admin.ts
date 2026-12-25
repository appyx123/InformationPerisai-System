import { asc } from "drizzle-orm";
import db, { tPengaturan } from "@/lib/db";

export async function getAdminSettings() {
  const rows = await db
    .select()
    .from(tPengaturan)
    .orderBy(asc(tPengaturan.kunci));
  return rows.map((r) => ({
    key: r.kunci,
    value: r.nilai,
    updatedBy: r.diperbaruiOleh,
    updatedAt: r.updatedAt,
  }));
}
