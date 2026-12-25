import { asc, eq, sql } from "drizzle-orm";
import db, { mDepartemen } from "@/lib/db";
import { normalizeMediaUrl } from "@/lib/media-url";

export async function getAdminDepartments() {
  const depts = await db
    .select({
      idDepartemen: mDepartemen.idDepartemen,
      namaDepartemen: mDepartemen.namaDepartemen,
      slug: mDepartemen.slug,
      singkatan: mDepartemen.singkatan,
      deskripsiSingkat: mDepartemen.deskripsiSingkat,
      tupoksiUtama: mDepartemen.tupoksiUtama,
      fotoGrup: mDepartemen.fotoGrup,
      urutan: mDepartemen.urutan,
      isActive: mDepartemen.isActive,
      prokerCount: sql<number>`(SELECT COUNT(*) FROM T_Proker WHERE id_departemen = ${mDepartemen.idDepartemen})`,
      kepengurusanCount: sql<number>`(SELECT COUNT(*) FROM T_Kepengurusan WHERE id_departemen = ${mDepartemen.idDepartemen})`,
    })
    .from(mDepartemen)
    .orderBy(asc(mDepartemen.urutan));

  return depts.map((d) => ({
    id: String(d.idDepartemen),
    name: d.namaDepartemen,
    slug: d.slug,
    code: d.singkatan,
    description: d.deskripsiSingkat || d.tupoksiUtama || "",
    logoUrl: normalizeMediaUrl(d.fotoGrup),
    orderIndex: d.urutan,
    isActive: Boolean(d.isActive),
    _count: {
      workPrograms: Number(d.prokerCount ?? 0),
      members: Number(d.kepengurusanCount ?? 0),
    },
  }));
}

export async function getAdminDepartmentById(id: string) {
  const numId = parseInt(id, 10);
  const rows = isNaN(numId)
    ? await db
        .select()
        .from(mDepartemen)
        .where(eq(mDepartemen.slug, id))
        .limit(1)
    : await db
        .select()
        .from(mDepartemen)
        .where(eq(mDepartemen.idDepartemen, numId))
        .limit(1);

  const d = rows[0];
  if (!d) return null;

  return {
    id: String(d.idDepartemen),
    name: d.namaDepartemen,
    slug: d.slug,
    code: d.singkatan,
    description: d.deskripsiSingkat || d.tupoksiUtama || "",
    logoUrl: normalizeMediaUrl(d.fotoGrup),
    orderIndex: d.urutan,
    isActive: Boolean(d.isActive),
    profile: {
      slug: d.slug,
      shortDescription: d.deskripsiSingkat,
      description: d.tupoksiUtama,
      vision: d.visi,
      mission: d.misi,
    },
  };
}
