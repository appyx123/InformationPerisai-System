import { asc, desc, eq } from "drizzle-orm";
import db, { mAkun, mRole, queryRead } from "@/lib/db";
import type { PermissionKey } from "@/types/permissions";

export interface RoleListItem {
  id: number;
  name: string;
  label: string;
  description: string | null;
  permissions: PermissionKey[];
  isSystem: boolean;
  userCount: number;
  users: {
    idPerisai: string;
    namaLengkap: string;
    email: string;
    fotoUrl: string | null;
  }[];
  createdAt: number;
  updatedAt: number;
}

export interface EligibleUser {
  idPerisai: string;
  namaLengkap: string;
  email: string;
  fotoUrl: string | null;
  currentRole: string;
  idRole: number;
}

function parsePermissions(raw: string | null | undefined): PermissionKey[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PermissionKey[]) : [];
  } catch {
    return [];
  }
}

/**
 * Mengambil daftar peran modul CMS di basis data dengan jumlah akun aktif yang terikat
 * (sumber utama: T_Akun_Role, fallback: M_Akun.id_role).
 */
export async function getRoles(): Promise<RoleListItem[]> {
  try {
    const roles = await db
      .select()
      .from(mRole)
      .where(eq(mRole.modul, "cms"))
      .orderBy(desc(mRole.isSystem), asc(mRole.idRole));

    const memberships = await queryRead<{
      id_role: number;
      id_perisai: string;
      nama_lengkap: string;
      email: string;
      foto_url: string | null;
    }>(
      `SELECT ar.id_role, a.id_perisai, a.nama_lengkap, a.email, a.foto_url
       FROM T_Akun_Role ar
       JOIN M_Role r ON r.id_role = ar.id_role AND r.modul = 'cms'
       JOIN M_Akun ak ON ak.id_akun = ar.id_akun AND ak.is_active = 1
       JOIN M_Anggota a ON a.id_perisai = ak.id_perisai`
    );

    const byRole = new Map<number, RoleListItem["users"]>();
    for (const row of memberships) {
      const rid = Number(row.id_role);
      const list = byRole.get(rid) ?? [];
      list.push({
        idPerisai: String(row.id_perisai),
        namaLengkap: String(row.nama_lengkap),
        email: String(row.email),
        fotoUrl: row.foto_url ? String(row.foto_url) : null,
      });
      byRole.set(rid, list);
    }

    return roles.map((role) => {
      const users = byRole.get(role.idRole) ?? [];
      return {
        id: role.idRole,
        name: role.namaRole,
        label: role.label,
        description: role.deskripsi,
        permissions: parsePermissions(role.permissions),
        isSystem: Boolean(role.isSystem),
        userCount: users.length,
        users,
        createdAt: role.createdAt,
        updatedAt: role.updatedAt,
      };
    });
  } catch {
    // Fallback untuk DB lokal yang belum memiliki kolom modul / tabel T_Akun_Role
    const roles = await db.query.mRole.findMany({
      orderBy: [desc(mRole.isSystem), asc(mRole.idRole)],
      with: {
        akun: {
          where: eq(mAkun.isActive, 1),
          columns: { idPerisai: true },
          with: {
            anggota: {
              columns: {
                idPerisai: true,
                namaLengkap: true,
                email: true,
                fotoUrl: true,
              },
            },
          },
        },
      },
    });

    return roles.map((role) => {
      const users = (role.akun || [])
        .map((a) => a.anggota)
        .filter((m): m is RoleListItem["users"][number] => Boolean(m));

      return {
        id: role.idRole,
        name: role.namaRole,
        label: role.label,
        description: role.deskripsi,
        permissions: parsePermissions(role.permissions),
        isSystem: Boolean(role.isSystem),
        userCount: role.akun?.length || 0,
        users,
        createdAt: role.createdAt,
        updatedAt: role.updatedAt,
      };
    });
  }
}

/**
 * Mengambil detail peran berdasarkan ID beserta daftar akun yang saat ini terikat
 */
export async function getRoleById(id: number): Promise<RoleListItem | null> {
  const rawRole = await db.query.mRole.findFirst({
    where: eq(mRole.idRole, id),
    with: {
      akun: {
        columns: { idPerisai: true },
        with: {
          anggota: {
            columns: {
              idPerisai: true,
              namaLengkap: true,
              email: true,
              fotoUrl: true,
            },
          },
        },
      },
    },
  });

  if (!rawRole) return null;

  let users: RoleListItem["users"] = (rawRole.akun || [])
    .map((a) => a.anggota)
    .filter((m): m is RoleListItem["users"][number] => Boolean(m));

  try {
    const arUsers = await queryRead<{
      id_perisai: string;
      nama_lengkap: string;
      email: string;
      foto_url: string | null;
    }>(
      `SELECT a.id_perisai, a.nama_lengkap, a.email, a.foto_url
       FROM T_Akun_Role ar
       JOIN M_Akun ak ON ak.id_akun = ar.id_akun
       JOIN M_Anggota a ON a.id_perisai = ak.id_perisai
       WHERE ar.id_role = ?`,
      [id]
    );
    users = arUsers.map((u) => ({
      idPerisai: String(u.id_perisai),
      namaLengkap: String(u.nama_lengkap),
      email: String(u.email),
      fotoUrl: u.foto_url ? String(u.foto_url) : null,
    }));
  } catch {
    // Fallback ke relasi M_Akun.id_role
  }

  return {
    id: rawRole.idRole,
    name: rawRole.namaRole,
    label: rawRole.label,
    description: rawRole.deskripsi,
    permissions: parsePermissions(rawRole.permissions),
    isSystem: Boolean(rawRole.isSystem),
    userCount: users.length,
    users,
    createdAt: rawRole.createdAt,
    updatedAt: rawRole.updatedAt,
  };
}

/**
 * Mengambil seluruh akun pengurus aktif yang dapat dialokasikan ke peran
 */
export async function getEligibleUsers(): Promise<EligibleUser[]> {
  try {
    const rows = await queryRead<{
      id_perisai: string;
      nama_lengkap: string | null;
      email: string | null;
      foto_url: string | null;
      nama_role: string | null;
      id_role: number | null;
    }>(
      `SELECT
        ak.id_perisai,
        a.nama_lengkap,
        a.email,
        a.foto_url,
        COALESCE(r_cms.nama_role, r_legacy.nama_role) AS nama_role,
        COALESCE(r_cms.id_role, ak.id_role) AS id_role
      FROM M_Akun ak
      LEFT JOIN M_Anggota a ON a.id_perisai = ak.id_perisai
      LEFT JOIN T_Akun_Role ar ON ar.id_akun = ak.id_akun AND ar.id_role IN (
        SELECT id_role FROM M_Role WHERE modul = 'cms'
      )
      LEFT JOIN M_Role r_cms ON r_cms.id_role = ar.id_role
      LEFT JOIN M_Role r_legacy ON r_legacy.id_role = ak.id_role
      WHERE ak.is_active = 1
      GROUP BY ak.id_akun
      ORDER BY ak.created_at DESC`
    );

    return rows.map((r) => ({
      idPerisai: String(r.id_perisai),
      namaLengkap: String(r.nama_lengkap || "Tanpa Nama"),
      email: String(r.email || r.id_perisai),
      fotoUrl: r.foto_url ? String(r.foto_url) : null,
      currentRole: String(r.nama_role || "Anggota"),
      idRole: Number(r.id_role || 0),
    }));
  } catch {
    const akuns = await db.query.mAkun.findMany({
      where: eq(mAkun.isActive, 1),
      with: {
        anggota: {
          columns: {
            idPerisai: true,
            namaLengkap: true,
            email: true,
            fotoUrl: true,
          },
        },
        role: {
          columns: {
            idRole: true,
            namaRole: true,
          },
        },
      },
      orderBy: [desc(mAkun.createdAt)],
    });

    return akuns.map((a) => ({
      idPerisai: a.idPerisai,
      namaLengkap: a.anggota?.namaLengkap || "Tanpa Nama",
      email: a.anggota?.email || a.idPerisai,
      fotoUrl: a.anggota?.fotoUrl || null,
      currentRole: a.role?.namaRole || "Anggota",
      idRole: a.role?.idRole || a.idRole || 0,
    }));
  }
}
