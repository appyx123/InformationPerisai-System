"use server";

import { eq, ne } from "drizzle-orm";
import db, { mPeriode } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";
import { periodSchema, type PeriodInput } from "./schema";
import type { ActionResponse } from "@/types";
import { revalidatePublicPaths } from "@/lib/revalidate";

export async function createPeriodAction(data: PeriodInput): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "departments:manage")) {
    return { success: false, message: "Akses ditolak: Hanya Super Admin / Pimpinan yang berhak menambah periode kepengurusan." };
  }

  const parsed = periodSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, message: "Data tidak valid", errors: parsed.error.flatten().fieldErrors };
  }

  try {
    const sYear = new Date(parsed.data.startDate).getFullYear() || 2026;
    const eYear = parsed.data.endDate ? new Date(parsed.data.endDate).getFullYear() : sYear + 1;

    if (parsed.data.isActive) {
      await db.update(mPeriode).set({ isActive: 0 });
    }

    const [period] = await db
      .insert(mPeriode)
      .values({
        namaPeriode: parsed.data.name,
        isActive: parsed.data.isActive ? 1 : 0,
        tahunMulai: sYear,
        tahunSelesai: eYear,
      })
      .returning();

    await writeAuditLog({
      userId: session.user.id,
      action: "CREATE_PERIOD",
      resource: "periods",
      resourceId: String(period.idPeriode),
    });

    await revalidatePublicPaths([
      "/",
      "/tentang",
      "/tentang/sumber-daya",
      "/admin/periods",
    ]);
    return { success: true, data: { id: String(period.idPeriode), ...period } };
  } catch (err: unknown) {
    return { success: false, message: "Gagal menyimpan periode: " + (err instanceof Error ? err.message : String(err)) };
  }
}

export async function updatePeriodAction(id: string, data: PeriodInput): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "departments:manage")) {
    return { success: false, message: "Akses ditolak: Anda tidak memiliki izin memperbarui periode." };
  }

  const parsed = periodSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, message: "Data tidak valid", errors: parsed.error.flatten().fieldErrors };
  }

  const numId = parseInt(id, 10);
  if (isNaN(numId)) return { success: false, message: "ID periode tidak valid." };

  try {
    const sYear = new Date(parsed.data.startDate).getFullYear() || 2026;
    const eYear = parsed.data.endDate ? new Date(parsed.data.endDate).getFullYear() : sYear + 1;

    if (parsed.data.isActive) {
      await db
        .update(mPeriode)
        .set({ isActive: 0 })
        .where(ne(mPeriode.idPeriode, numId));
    }

    const [updated] = await db
      .update(mPeriode)
      .set({
        namaPeriode: parsed.data.name,
        isActive: parsed.data.isActive ? 1 : 0,
        tahunMulai: sYear,
        tahunSelesai: eYear,
      })
      .where(eq(mPeriode.idPeriode, numId))
      .returning();

    if (!updated) {
      return { success: false, message: "Periode tidak ditemukan." };
    }

    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE_PERIOD",
      resource: "periods",
      resourceId: id,
    });

    await revalidatePublicPaths([
      "/",
      "/tentang",
      "/tentang/sumber-daya",
      "/admin/periods",
    ]);
    return { success: true, data: { id: String(updated.idPeriode), ...updated } };
  } catch (err: unknown) {
    return { success: false, message: "Gagal memperbarui periode: " + (err instanceof Error ? err.message : String(err)) };
  }
}

export async function setActivePeriodAction(id: string): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "departments:manage")) {
    return { success: false, message: "Akses ditolak: Anda tidak memiliki izin mengaktifkan periode." };
  }

  const numId = parseInt(id, 10);
  if (isNaN(numId)) return { success: false, message: "ID periode tidak valid." };

  try {
    await db.update(mPeriode).set({ isActive: 0 });
    await db
      .update(mPeriode)
      .set({ isActive: 1 })
      .where(eq(mPeriode.idPeriode, numId));

    await writeAuditLog({
      userId: session.user.id,
      action: "SET_ACTIVE_PERIOD",
      resource: "periods",
      resourceId: id,
    });

    await revalidatePublicPaths([
      "/",
      "/tentang",
      "/tentang/sumber-daya",
      "/admin/periods",
    ]);
    return { success: true };
  } catch (err: unknown) {
    return { success: false, message: "Gagal mengaktifkan periode: " + (err instanceof Error ? err.message : String(err)) };
  }
}
