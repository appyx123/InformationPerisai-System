"use server";

import { and, eq } from "drizzle-orm";
import db, { mAnggota, mFakultas, mJabatan, mJurusan, tKepengurusan } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";
import { memberSchema, type MemberInput } from "./schema";
import type { ActionResponse } from "@/types";
import { revalidatePublicPaths } from "@/lib/revalidate";

function inferPositionHierarchy(roleTitle: string): { levelHirarki: number; tier: "inti" | "kadep" | "staf" } {
  const lower = roleTitle.trim().toLowerCase();
  if (
    /\b(kadep|kepala\s+departemen|koordinator\s+departemen|kepala\s+divisi)\b/.test(lower)
  ) {
    return { levelHirarki: 3, tier: "kadep" };
  }
  if (
    /\b(ketua|wakil\s+ketua|sekretaris|bendahara)\b/.test(lower) &&
    !/\b(departemen|divisi|bidang)\b/.test(lower)
  ) {
    return { levelHirarki: lower.includes("ketua") ? 1 : 2, tier: "inti" };
  }
  return { levelHirarki: 4, tier: "staf" };
}

async function resolveJurusanId(
  facultyRaw?: string | null,
  majorRaw?: string | null
): Promise<number | null> {
  const major = (majorRaw || "").trim();
  const faculty = (facultyRaw || "").trim();
  if (!major && !faculty) return null;

  const fakultasName = faculty || "Umum";
  let [fakultas] = await db
    .select()
    .from(mFakultas)
    .where(eq(mFakultas.namaFakultas, fakultasName))
    .limit(1);
  if (!fakultas) {
    [fakultas] = await db
      .insert(mFakultas)
      .values({ namaFakultas: fakultasName })
      .returning();
  }

  if (!major) return null;

  let [jurusan] = await db
    .select()
    .from(mJurusan)
    .where(
      and(
        eq(mJurusan.idFakultas, fakultas.idFakultas),
        eq(mJurusan.namaJurusan, major)
      )
    )
    .limit(1);
  if (!jurusan) {
    [jurusan] = await db
      .insert(mJurusan)
      .values({ idFakultas: fakultas.idFakultas, namaJurusan: major })
      .returning();
  }
  return jurusan.idJurusan;
}

export async function createMemberAction(data: MemberInput): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "members:create")) {
    return { success: false, message: "Akses ditolak: Anda tidak memiliki izin menambah anggota/pengurus." };
  }

  const parsed = memberSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, message: "Data tidak valid", errors: parsed.error.flatten().fieldErrors };
  }

  try {
    const periodId = parseInt(parsed.data.periodId, 10) || 1;
    const deptId = parsed.data.departmentId ? parseInt(parsed.data.departmentId, 10) : null;
    const { levelHirarki, tier } = inferPositionHierarchy(parsed.data.roleOrTitle);

    // Cari atau buat jabatan dengan level hierarki yang akurat
    let [jabatan] = await db
      .select()
      .from(mJabatan)
      .where(eq(mJabatan.namaJabatan, parsed.data.roleOrTitle.trim()))
      .limit(1);
    if (!jabatan) {
      [jabatan] = await db
        .insert(mJabatan)
        .values({
          namaJabatan: parsed.data.roleOrTitle.trim(),
          idDepartemen: deptId,
          levelHirarki,
        })
        .returning();
    }

    const idJurusan = await resolveJurusanId(parsed.data.faculty, parsed.data.major);

    // Buat ID anggota unik; gunakan NIM dari form jika diisi
    const uniqueSuffix = `${Date.now().toString().slice(-4)}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const prnId = `PRN${uniqueSuffix}`;
    const cleanNim = (parsed.data.nim || "").trim() || prnId;

    const [anggota] = await db
      .insert(mAnggota)
      .values({
        idPerisai: prnId,
        namaLengkap: parsed.data.name.trim(),
        nim: cleanNim,
        idJurusan,
        angkatan: new Date().getFullYear(),
        gen: 11,
        email: `${prnId.toLowerCase()}@perisai.umi.ac.id`,
        fotoUrl: parsed.data.avatarUrl || null,
        status: parsed.data.isActive ? "aktif" : "cuti",
      })
      .returning();

    let kepengurusan;
    try {
      const [created] = await db
        .insert(tKepengurusan)
        .values({
          idPeriode: periodId,
          idPerisai: anggota.idPerisai,
          idJabatan: jabatan.idJabatan,
          idDepartemen: deptId,
          tier,
          status: parsed.data.isActive ? "aktif" : "cuti",
          urutan: parsed.data.orderIndex ?? 0,
        })
        .returning();
      kepengurusan = created;
    } catch (innerErr) {
      await db.delete(mAnggota).where(eq(mAnggota.idPerisai, anggota.idPerisai)).catch(() => {});
      throw innerErr;
    }

    await writeAuditLog({
      userId: session.user.id,
      action: "CREATE_MEMBER",
      resource: "members",
      resourceId: String(kepengurusan.idKepengurusan),
      details: { name: anggota.namaLengkap, role: parsed.data.roleOrTitle, tier },
    });

    await revalidatePublicPaths([
      "/",
      "/tentang",
      "/tentang/sumber-daya",
      "/tentang/struktur",
      "/admin/members",
    ]);
    return { success: true, data: { id: String(kepengurusan.idKepengurusan), ...kepengurusan } };
  } catch (err: unknown) {
    return { success: false, message: "Gagal menyimpan pengurus: " + (err instanceof Error ? err.message : String(err)) };
  }
}

export async function updateMemberAction(id: string, data: MemberInput): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "members:update")) {
    return { success: false, message: "Akses ditolak: Anda tidak memiliki izin mengubah data pengurus." };
  }

  const parsed = memberSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, message: "Data tidak valid", errors: parsed.error.flatten().fieldErrors };
  }

  const numId = parseInt(id, 10);
  if (isNaN(numId)) return { success: false, message: "ID pengurus tidak valid." };

  try {
    const [existing] = await db
      .select()
      .from(tKepengurusan)
      .where(eq(tKepengurusan.idKepengurusan, numId))
      .limit(1);
    if (!existing) return { success: false, message: "Data kepengurusan tidak ditemukan." };

    const deptId = parsed.data.departmentId ? parseInt(parsed.data.departmentId, 10) : null;
    const periodId = parseInt(parsed.data.periodId, 10) || existing.idPeriode;
    const { levelHirarki, tier } = inferPositionHierarchy(parsed.data.roleOrTitle);

    let [jabatan] = await db
      .select()
      .from(mJabatan)
      .where(eq(mJabatan.namaJabatan, parsed.data.roleOrTitle.trim()))
      .limit(1);
    if (!jabatan) {
      [jabatan] = await db
        .insert(mJabatan)
        .values({
          namaJabatan: parsed.data.roleOrTitle.trim(),
          idDepartemen: deptId,
          levelHirarki,
        })
        .returning();
    }

    const idJurusan = await resolveJurusanId(parsed.data.faculty, parsed.data.major);
    const cleanNim = (parsed.data.nim || "").trim();

    await db
      .update(mAnggota)
      .set({
        namaLengkap: parsed.data.name.trim(),
        ...(cleanNim && cleanNim !== "-" ? { nim: cleanNim } : {}),
        ...(idJurusan !== null ? { idJurusan } : {}),
        fotoUrl: parsed.data.avatarUrl || null,
        status: parsed.data.isActive ? "aktif" : "cuti",
      })
      .where(eq(mAnggota.idPerisai, existing.idPerisai));

    const [updated] = await db
      .update(tKepengurusan)
      .set({
        idJabatan: jabatan.idJabatan,
        idDepartemen: deptId,
        idPeriode: periodId,
        tier,
        status: parsed.data.isActive ? "aktif" : "cuti",
        urutan: parsed.data.orderIndex ?? 0,
      })
      .where(eq(tKepengurusan.idKepengurusan, numId))
      .returning();

    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE_MEMBER",
      resource: "members",
      resourceId: id,
      details: { name: parsed.data.name, role: parsed.data.roleOrTitle, tier },
    });

    await revalidatePublicPaths([
      "/",
      "/tentang",
      "/tentang/sumber-daya",
      "/tentang/struktur",
      "/admin/members",
    ]);
    return { success: true, data: { id: String(updated.idKepengurusan), ...updated } };
  } catch (err: unknown) {
    return { success: false, message: "Gagal memperbarui pengurus: " + (err instanceof Error ? err.message : String(err)) };
  }
}

export async function deleteMemberAction(id: string): Promise<ActionResponse> {
  const session = await getSession();
  if (!session || !hasPermission(session.user, "members:delete")) {
    return { success: false, message: "Akses ditolak: Anda tidak memiliki izin menghapus pengurus." };
  }

  const numId = parseInt(id, 10);
  if (isNaN(numId)) return { success: false, message: "ID pengurus tidak valid." };

  try {
    const existing = await db.query.tKepengurusan.findFirst({
      where: eq(tKepengurusan.idKepengurusan, numId),
      with: { anggota: true },
    });
    await db.delete(tKepengurusan).where(eq(tKepengurusan.idKepengurusan, numId));
    await writeAuditLog({
      userId: session.user.id,
      action: "DELETE_MEMBER",
      resource: "members",
      resourceId: id,
      details: existing?.anggota ? { name: existing.anggota.namaLengkap } : undefined,
    });

    await revalidatePublicPaths([
      "/",
      "/tentang",
      "/tentang/sumber-daya",
      "/tentang/struktur",
      "/admin/members",
    ]);
    return { success: true };
  } catch (err: unknown) {
    return { success: false, message: "Gagal menghapus pengurus: " + (err instanceof Error ? err.message : String(err)) };
  }
}
