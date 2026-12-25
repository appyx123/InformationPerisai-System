import { asc, desc, eq } from "drizzle-orm";
import db, { mAkun, mRole } from "@/lib/db";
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
 * Mengambil daftar seluruh peran di basis data dengan jumlah akun yang terikat
 */
export async function getRoles(): Promise<RoleListItem[]> {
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

  const users = (rawRole.akun || [])
    .map((a) => a.anggota)
    .filter((m): m is RoleListItem["users"][number] => Boolean(m));

  return {
    id: rawRole.idRole,
    name: rawRole.namaRole,
    label: rawRole.label,
    description: rawRole.deskripsi,
    permissions: parsePermissions(rawRole.permissions),
    isSystem: Boolean(rawRole.isSystem),
    userCount: rawRole.akun?.length || 0,
    users,
    createdAt: rawRole.createdAt,
    updatedAt: rawRole.updatedAt,
  };
}

/**
 * Mengambil seluruh akun pengurus aktif yang dapat dialokasikan ke peran
 */
export async function getEligibleUsers(): Promise<EligibleUser[]> {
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
