import { desc, eq, sql } from "drizzle-orm";
import db, { mPeriode } from "@/lib/db";

export async function getAdminPeriods() {
  const periods = await db
    .select({
      idPeriode: mPeriode.idPeriode,
      namaPeriode: mPeriode.namaPeriode,
      tahunMulai: mPeriode.tahunMulai,
      tahunSelesai: mPeriode.tahunSelesai,
      isActive: mPeriode.isActive,
      membersCount: sql<number>`(SELECT COUNT(*) FROM T_Kepengurusan WHERE id_periode = ${mPeriode.idPeriode})`,
    })
    .from(mPeriode)
    .orderBy(desc(mPeriode.tahunMulai));

  return periods.map((p) => ({
    id: String(p.idPeriode),
    name: p.namaPeriode,
    startDate: p.tahunMulai,
    endDate: p.tahunSelesai,
    isCurrent: p.isActive,
    _count: { members: Number(p.membersCount ?? 0) },
  }));
}

export async function getAdminPeriodById(id: string) {
  const numId = parseInt(id, 10);
  if (isNaN(numId)) return null;

  const [p] = await db
    .select()
    .from(mPeriode)
    .where(eq(mPeriode.idPeriode, numId))
    .limit(1);

  if (!p) return null;

  return {
    id: String(p.idPeriode),
    name: p.namaPeriode,
    startDate: p.tahunMulai,
    endDate: p.tahunSelesai,
    isCurrent: p.isActive,
  };
}

export async function getActivePeriod() {
  const [p] = await db
    .select()
    .from(mPeriode)
    .where(eq(mPeriode.isActive, 1))
    .limit(1);

  if (!p) return null;

  return {
    id: String(p.idPeriode),
    name: p.namaPeriode,
    startDate: p.tahunMulai,
    endDate: p.tahunSelesai,
    isCurrent: p.isActive,
  };
}
