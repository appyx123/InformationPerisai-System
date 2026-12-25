"use server";

import { eq, inArray, sql } from "drizzle-orm";
import db, { mAkun, mRole, queryRead } from "@/lib/db";
import { syncCmsRolesForAccounts } from "./sync-role";
import { getSession, clearSessionMemoryCache } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";
import { roleSchema, type RoleInput } from "./schema";
import type { ActionResponse } from "@/types";
import { revalidatePath } from "next/cache";

/**
 * Membuat peran kustom baru beserta hak akses granular dan penetapan akun pengguna
 */
export async function createRoleAction(data: RoleInput): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "users:assign_role")) {
    return {
      success: false,
      message: "Akses ditolak: Hanya Super Admin yang berhak mengelola peran dan izin sistem.",
    };
  }

  const parsed = roleSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      message: "Data peran tidak valid.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const normalizedName = parsed.data.name
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

  try {
    const [existing] = await db
      .select({ idRole: mRole.idRole })
      .from(mRole)
      .where(eq(mRole.namaRole, normalizedName))
      .limit(1);

    if (existing) {
      return {
        success: false,
        message: `Peran dengan nama kode '${normalizedName}' sudah ada. Gunakan nama yang berbeda.`,
      };
    }

    const now = Math.floor(Date.now() / 1000);
    const permissionsJson = JSON.stringify(parsed.data.permissions);

    const [newRole] = await db
      .insert(mRole)
      .values({
        namaRole: normalizedName,
        label: parsed.data.label.trim(),
        deskripsi: parsed.data.description?.trim() || null,
        permissions: permissionsJson,
        modul: "cms",
        isSystem: false,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    // Tetapkan pengguna ke peran baru jika ada (sinkronkan T_Akun_Role modul 'cms' + M_Akun.id_role)
    if (parsed.data.assignedUserIds && parsed.data.assignedUserIds.length > 0) {
      const targetAkuns = await db
        .select({ idAkun: mAkun.idAkun })
        .from(mAkun)
        .where(inArray(mAkun.idPerisai, parsed.data.assignedUserIds));
      await syncCmsRolesForAccounts({
        idAkunList: targetAkuns.map((a) => a.idAkun),
        newCmsRoleId: newRole.idRole,
        actorIdPerisai: session.user.id,
        now,
      });
    }

    await writeAuditLog({
      userId: session.user.id,
      action: "CREATE_ROLE",
      resource: "roles",
      resourceId: String(newRole.idRole),
      details: {
        name: newRole.namaRole,
        permissionsCount: parsed.data.permissions.length,
        assignedUsersCount: parsed.data.assignedUserIds?.length || 0,
      },
    });

    revalidatePath("/admin/roles");
    revalidatePath("/admin/users");
    return { success: true, data: { id: newRole.idRole, name: newRole.namaRole } };
  } catch (err: unknown) {
    return {
      success: false,
      message: "Gagal membuat peran: " + (err instanceof Error ? err.message : String(err)),
    };
  }
}

/**
 * Memperbarui data peran, matriks hak akses, dan anggota pengguna yang terikat
 */
export async function updateRoleAction(
  id: number | string,
  data: RoleInput
): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "users:assign_role")) {
    return {
      success: false,
      message: "Akses ditolak: Hanya Super Admin yang berhak mengelola peran dan izin sistem.",
    };
  }

  const numId = typeof id === "string" ? parseInt(id, 10) : id;
  if (isNaN(numId)) {
    return { success: false, message: "ID peran tidak valid." };
  }

  const parsed = roleSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      message: "Data peran tidak valid.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const existing = await db.query.mRole.findFirst({
      where: eq(mRole.idRole, numId),
      with: {
        akun: {
          columns: { idPerisai: true },
        },
      },
    });

    if (!existing) {
      return { success: false, message: "Peran tidak ditemukan." };
    }

    const now = Math.floor(Date.now() / 1000);
    const normalizedName = existing.isSystem
      ? existing.namaRole // Peran sistem tidak boleh diubah nama kodenya demi stabilitas sistem
      : parsed.data.name.trim().toUpperCase().replace(/\s+/g, "_");

    // Jika nama peran kustom diubah, pastikan tidak menabrak peran lain
    if (!existing.isSystem && normalizedName !== existing.namaRole) {
      const [duplicate] = await db
        .select({ idRole: mRole.idRole })
        .from(mRole)
        .where(eq(mRole.namaRole, normalizedName))
        .limit(1);
      if (duplicate && duplicate.idRole !== numId) {
        return {
          success: false,
          message: `Peran dengan nama kode '${normalizedName}' sudah ada.`,
        };
      }
    }

    const permissionsJson = JSON.stringify(parsed.data.permissions);

    const [updatedRole] = await db
      .update(mRole)
      .set({
        namaRole: normalizedName,
        label: parsed.data.label.trim(),
        deskripsi: parsed.data.description?.trim() || null,
        permissions: permissionsJson,
        updatedAt: now,
      })
      .where(eq(mRole.idRole, numId))
      .returning();

    // Kelola alokasi akun pengguna (User Assignment) menggunakan T_Akun_Role + M_Akun.id_role
    const targetUserIds = new Set(parsed.data.assignedUserIds || []);
    let currentUserIds = new Set(existing.akun.map((a) => a.idPerisai));
    try {
      const arRows = await queryRead<{ id_perisai: string }>(
        `SELECT ak.id_perisai
         FROM T_Akun_Role ar
         JOIN M_Akun ak ON ak.id_akun = ar.id_akun
         WHERE ar.id_role = ?`,
        [numId]
      );
      if (arRows.length > 0) {
        currentUserIds = new Set(arRows.map((r) => String(r.id_perisai)));
      }
    } catch {
      // Fallback ke existing.akun bila DB lokal belum memiliki T_Akun_Role
    }

    // Akun yang baru ditambahkan ke peran ini
    const toAdd = [...targetUserIds].filter((uid) => !currentUserIds.has(uid));
    if (toAdd.length > 0) {
      const addAkuns = await db
        .select({ idAkun: mAkun.idAkun })
        .from(mAkun)
        .where(inArray(mAkun.idPerisai, toAdd));
      await syncCmsRolesForAccounts({
        idAkunList: addAkuns.map((a) => a.idAkun),
        newCmsRoleId: numId,
        actorIdPerisai: session.user.id,
        now,
      });
    }

    // Akun yang dikeluarkan dari peran ini (fallback ke role default EDITOR id: 4 atau ANGGOTA id: 5)
    const toRemove = [...currentUserIds].filter((uid) => !targetUserIds.has(uid));
    if (toRemove.length > 0 && !existing.isSystem) {
      const [defaultRole] = await db
        .select({ idRole: mRole.idRole })
        .from(mRole)
        .where(eq(mRole.namaRole, "EDITOR"))
        .limit(1);
      const fallbackRoleId = defaultRole ? defaultRole.idRole : 4;

      const removeAkuns = await db
        .select({ idAkun: mAkun.idAkun })
        .from(mAkun)
        .where(inArray(mAkun.idPerisai, toRemove));
      await syncCmsRolesForAccounts({
        idAkunList: removeAkuns.map((a) => a.idAkun),
        newCmsRoleId: fallbackRoleId,
        actorIdPerisai: session.user.id,
        now,
      });
    }

    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE_ROLE",
      resource: "roles",
      resourceId: String(numId),
      details: {
        name: updatedRole.namaRole,
        permissionsCount: parsed.data.permissions.length,
        assignedUsersCount: targetUserIds.size,
      },
    });

    clearSessionMemoryCache();
    revalidatePath("/admin/roles");
    revalidatePath("/admin/users");
    return { success: true, data: { id: updatedRole.idRole, name: updatedRole.namaRole } };
  } catch (err: unknown) {
    return {
      success: false,
      message: "Gagal memperbarui peran: " + (err instanceof Error ? err.message : String(err)),
    };
  }
}

/**
 * Menghapus peran kustom (failsafe: menolak jika peran sistem atau masih memiliki pengguna terikat)
 */
export async function deleteRoleAction(id: number | string): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "users:assign_role")) {
    return {
      success: false,
      message: "Akses ditolak: Hanya Super Admin yang berhak menghapus peran.",
    };
  }

  const numId = typeof id === "string" ? parseInt(id, 10) : id;
  if (isNaN(numId)) {
    return { success: false, message: "ID peran tidak valid." };
  }

  try {
    const [existing] = await db
      .select({
        idRole: mRole.idRole,
        namaRole: mRole.namaRole,
        isSystem: mRole.isSystem,
        akunCount: sql<number>`(SELECT COUNT(*) FROM M_Akun WHERE id_role = ${mRole.idRole})`,
      })
      .from(mRole)
      .where(eq(mRole.idRole, numId))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Peran tidak ditemukan." };
    }

    // Failsafe 1: Peran sistem tidak boleh dihapus
    if (existing.isSystem) {
      return {
        success: false,
        message: "Peran sistem ('" + existing.namaRole + "') terproteksi dan tidak dapat dihapus.",
      };
    }

    // Failsafe 2: Peran yang masih digunakan oleh akun (baik di M_Akun maupun T_Akun_Role) tidak boleh dihapus
    let akunCount = Number(existing.akunCount ?? 0);
    try {
      const arCountRows = await queryRead<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM T_Akun_Role WHERE id_role = ?`,
        [numId]
      );
      akunCount = Math.max(akunCount, Number(arCountRows[0]?.cnt ?? 0));
    } catch {
      // Fallback bila DB lokal belum memiliki T_Akun_Role
    }
    if (akunCount > 0) {
      return {
        success: false,
        message: `Peran tidak dapat dihapus karena masih digunakan oleh ${akunCount} akun pengguna. Pindahkan akun tersebut ke peran lain terlebih dahulu.`,
      };
    }

    await db.delete(mRole).where(eq(mRole.idRole, numId));

    await writeAuditLog({
      userId: session.user.id,
      action: "DELETE_ROLE",
      resource: "roles",
      resourceId: String(numId),
      details: { name: existing.namaRole },
    });

    revalidatePath("/admin/roles");
    revalidatePath("/admin/users");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      message: "Gagal menghapus peran: " + (err instanceof Error ? err.message : String(err)),
    };
  }
}
