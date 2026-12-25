"use server";

import { eq } from "drizzle-orm";
import db, { mPeriode, tProker } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { slugify, generateUniqueSlug } from "@/lib/slug";
import { writeAuditLog } from "@/lib/audit";
import { workProgramSchema, type WorkProgramInput } from "./schema";
import type { ActionResponse, AuthUser } from "@/types";
import { revalidatePublicPaths } from "@/lib/revalidate";

/**
 * Validasi apakah pengguna adalah Kepala Departemen (Kadep)
 */
function isKadep(user: AuthUser): boolean {
  if (user.role === "SUPER_ADMIN") return false;
  const title = (user.positionTitle || "").toLowerCase();
  return (
    user.tier === "departemen" ||
    title.includes("kadep") ||
    title.includes("kepala departemen")
  );
}

export async function createWorkProgramAction(data: WorkProgramInput): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "programs:create")) {
    return { success: false, message: "Akses ditolak: Anda tidak memiliki izin mengelola program kerja." };
  }

  const parsed = workProgramSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, message: "Data tidak valid", errors: parsed.error.flatten().fieldErrors };
  }

  const deptId = parseInt(parsed.data.departmentId, 10);

  // Department Scoping Guard: Kadep hanya boleh membuat proker untuk departemennya sendiri
  if (isKadep(session.user)) {
    if (session.user.departmentNumericId && deptId !== session.user.departmentNumericId) {
      return {
        success: false,
        message: "Akses ditolak: Kepala Departemen hanya dapat mengelola program kerja departemennya sendiri.",
      };
    }
  }

  const slug = await generateUniqueSlug("tProker", parsed.data.slug || parsed.data.name);

  try {
    const now = Math.floor(Date.now() / 1000);
    let periodId = parseInt(parsed.data.periodId, 10);

    if (isNaN(periodId)) {
      const [activePeriode] = await db
        .select({ idPeriode: mPeriode.idPeriode })
        .from(mPeriode)
        .where(eq(mPeriode.isActive, 1))
        .limit(1);
      periodId = activePeriode ? activePeriode.idPeriode : 1;
    }

    const [proker] = await db
      .insert(tProker)
      .values({
        idDepartemen: isNaN(deptId) ? 1 : deptId,
        idPeriode: periodId,
        namaProker: parsed.data.name,
        slug,
        deskripsi: parsed.data.description,
        targetPelaksanaan: parsed.data.targetDate || null,
        indikatorKeberhasilan: parsed.data.objectives || null,
        fotoCover: parsed.data.coverImageUrl || null,
        status: parsed.data.status.toLowerCase(),
        diperbaruiOleh: session.user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await writeAuditLog({
      userId: session.user.id,
      action: "CREATE_WORK_PROGRAM",
      resource: "work_programs",
      resourceId: String(proker.idProker),
      details: { name: proker.namaProker },
    });

    await revalidatePublicPaths(["/", "/tentang/sumber-daya", "/admin/work-programs"]);
    return { success: true, data: { id: String(proker.idProker), slug: proker.slug } };
  } catch (err: unknown) {
    return { success: false, message: "Gagal menyimpan program kerja: " + (err instanceof Error ? err.message : String(err)) };
  }
}

export async function updateWorkProgramAction(id: string, data: WorkProgramInput): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "programs:update")) {
    return { success: false, message: "Akses ditolak." };
  }

  const parsed = workProgramSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, message: "Data tidak valid", errors: parsed.error.flatten().fieldErrors };
  }

  const idNum = parseInt(id, 10);
  if (isNaN(idNum)) {
    return { success: false, message: "ID program kerja tidak valid." };
  }

  try {
    const [existing] = await db
      .select()
      .from(tProker)
      .where(eq(tProker.idProker, idNum))
      .limit(1);
    if (!existing) {
      return { success: false, message: "Program kerja tidak ditemukan." };
    }

    const now = Math.floor(Date.now() / 1000);
    const slugTarget = parsed.data.slug ? parsed.data.slug : (parsed.data.name || existing.slug);
    const slug = await generateUniqueSlug("tProker", slugTarget, idNum);
    const deptId = parseInt(parsed.data.departmentId, 10);
    let periodId = parseInt(parsed.data.periodId, 10);

    // Department Scoping Guard: Kadep hanya boleh mengedit proker departemennya sendiri
    if (isKadep(session.user)) {
      if (session.user.departmentNumericId && existing.idDepartemen !== session.user.departmentNumericId) {
        return {
          success: false,
          message: "Akses ditolak: Kepala Departemen hanya dapat mengelola program kerja departemennya sendiri.",
        };
      }
      if (!isNaN(deptId) && session.user.departmentNumericId && deptId !== session.user.departmentNumericId) {
        return {
          success: false,
          message: "Akses ditolak: Tidak dapat memindahkan program kerja ke departemen lain.",
        };
      }
    }

    const updateData: {
      namaProker: string;
      slug: string;
      deskripsi: string;
      fotoCover: string | null;
      status: string;
      targetPelaksanaan: string | null;
      indikatorKeberhasilan: string | null;
      diperbaruiOleh: string;
      updatedAt: number;
      idDepartemen?: number;
      idPeriode?: number;
    } = {
      namaProker: parsed.data.name,
      slug,
      deskripsi: parsed.data.description,
      fotoCover: parsed.data.coverImageUrl || null,
      status: parsed.data.status.toLowerCase(),
      targetPelaksanaan: parsed.data.targetDate || null,
      indikatorKeberhasilan: parsed.data.objectives || null,
      diperbaruiOleh: session.user.id,
      updatedAt: now,
    };

    if (!isNaN(deptId)) updateData.idDepartemen = deptId;
    if (!isNaN(periodId)) updateData.idPeriode = periodId;

    const [updated] = await db
      .update(tProker)
      .set(updateData)
      .where(eq(tProker.idProker, idNum))
      .returning();

    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE_WORK_PROGRAM",
      resource: "work_programs",
      resourceId: id,
      details: { name: updated.namaProker, status: updated.status },
    });

    await revalidatePublicPaths(["/", "/tentang/sumber-daya", "/admin/work-programs"]);
    return { success: true, data: { id: String(updated.idProker), slug: updated.slug } };
  } catch (err: unknown) {
    return { success: false, message: "Gagal memperbarui program kerja: " + (err instanceof Error ? err.message : String(err)) };
  }
}

export async function deleteWorkProgramAction(id: string): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "programs:delete")) {
    return { success: false, message: "Akses ditolak." };
  }

  const idNum = parseInt(id, 10);
  if (isNaN(idNum)) {
    return { success: false, message: "ID program kerja tidak valid." };
  }

  try {
    const [existing] = await db
      .select()
      .from(tProker)
      .where(eq(tProker.idProker, idNum))
      .limit(1);
    if (!existing) {
      return { success: false, message: "Program kerja tidak ditemukan." };
    }

    // Department Scoping Guard: Kadep hanya boleh menghapus proker departemennya sendiri
    if (isKadep(session.user)) {
      if (session.user.departmentNumericId && existing.idDepartemen !== session.user.departmentNumericId) {
        return {
          success: false,
          message: "Akses ditolak: Kepala Departemen hanya dapat menghapus program kerja departemennya sendiri.",
        };
      }
    }

    await db.delete(tProker).where(eq(tProker.idProker, idNum));
    await writeAuditLog({
      userId: session.user.id,
      action: "DELETE_WORK_PROGRAM",
      resource: "work_programs",
      resourceId: id,
      details: { name: existing.namaProker },
    });

    await revalidatePublicPaths(["/", "/tentang/sumber-daya", "/admin/work-programs"]);
    return { success: true };
  } catch (err: unknown) {
    return { success: false, message: "Gagal menghapus program kerja: " + (err instanceof Error ? err.message : String(err)) };
  }
}
