"use server";

import db, { tPengaturan } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";
import type { ActionResponse } from "@/types";
import { revalidatePublicPaths } from "@/lib/revalidate";

export async function updateSettingsAction(
  settings: Array<{ key: string; value: string }>
): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "settings:update")) {
    return { success: false, message: "Akses ditolak: Hanya Super Admin / Pengurus Berwenang yang dapat mengubah pengaturan." };
  }

  try {
    const now = Math.floor(Date.now() / 1000);
    for (const item of settings) {
      await db
        .insert(tPengaturan)
        .values({
          kunci: item.key,
          nilai: item.value,
          tipe: "string",
          diperbaruiOleh: session.user.id,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: tPengaturan.kunci,
          set: {
            nilai: item.value,
            diperbaruiOleh: session.user.id,
            updatedAt: now,
          },
        });
    }

    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE_SETTINGS",
      resource: "settings",
      details: { count: settings.length },
    });

    await revalidatePublicPaths([
      "/",
      "/tentang",
      "/tentang/sejarah",
      "/tentang/visi-misi",
      "/kontak",
      "/admin/settings",
    ]);
    return { success: true };
  } catch (err: unknown) {
    return { success: false, message: "Gagal menyimpan pengaturan: " + (err instanceof Error ? err.message : String(err)) };
  }
}
