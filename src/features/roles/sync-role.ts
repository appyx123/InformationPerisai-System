import { and, eq, inArray } from "drizzle-orm";
import db, { mAkun, mRole, tAkunRole } from "@/lib/db";

/**
 * Menyelaraskan peran modul CMS untuk satu atau banyak akun pada:
 * 1) `T_Akun_Role` (sumber kebenaran multi-role lintas 3 sistem, hanya mengganti role dengan `modul = 'cms'`)
 * 2) `M_Akun.id_role` (fallback legacy untuk kompatibilitas)
 *
 * Role modul lain (`psdm`, `kompres`) di `T_Akun_Role` tidak pernah disentuh.
 */
export async function syncCmsRolesForAccounts({
  idAkunList,
  newCmsRoleId,
  actorIdPerisai,
  now = Math.floor(Date.now() / 1000),
}: {
  idAkunList: number[];
  newCmsRoleId: number;
  actorIdPerisai?: string | null;
  now?: number;
}): Promise<void> {
  if (idAkunList.length === 0) return;

  // 1. Update M_Akun.id_role (kompatibilitas backward)
  await db
    .update(mAkun)
    .set({ idRole: newCmsRoleId, updatedAt: now })
    .where(inArray(mAkun.idAkun, idAkunList));

  // 2. Sinkronkan T_Akun_Role khusus modul 'cms' (aman bila lokal SQLite belum punya T_Akun_Role)
  try {
    const cmsRoles = await db
      .select({ idRole: mRole.idRole })
      .from(mRole)
      .where(eq(mRole.modul, "cms"));
    const cmsRoleIds = cmsRoles.map((r) => r.idRole);

    if (cmsRoleIds.length > 0) {
      await db
        .delete(tAkunRole)
        .where(
          and(
            inArray(tAkunRole.idAkun, idAkunList),
            inArray(tAkunRole.idRole, cmsRoleIds)
          )
        );
    }

    await db
      .insert(tAkunRole)
      .values(
        idAkunList.map((idAkun) => ({
          idAkun,
          idRole: newCmsRoleId,
          ditetapkanOleh: actorIdPerisai || null,
          createdAt: now,
        }))
      )
      .onConflictDoNothing();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.includes("no such table") && !msg.includes("no such column")) {
      throw err;
    }
  }
}
