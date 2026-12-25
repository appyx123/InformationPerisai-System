import { eq } from "drizzle-orm";
import db, { batchRead, queryRead, mAkun, type SqlArg } from "@/lib/db";
import { parseDate } from "@/lib/dates";

export async function getAdminUsers({
  search = "",
  page = 1,
  pageSize = 8,
}: {
  search?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const safePage = Math.max(1, Number.isFinite(page) ? page : 1);
  const skip = (safePage - 1) * pageSize;
  const q = search.trim();

  const whereArgs: SqlArg[] = [];
  const whereSqlCms = q
    ? (() => {
        const like = `%${q}%`;
        whereArgs.push(like, like, like, like, like);
        return `WHERE (ak.id_perisai LIKE ? OR a.nama_lengkap LIKE ? OR a.email LIKE ? OR COALESCE(r_cms.nama_role, r_legacy.nama_role) LIKE ? OR COALESCE(r_cms.label, r_legacy.label) LIKE ?)`;
      })()
    : "";

  const baseFromCms = `
    FROM M_Akun ak
    LEFT JOIN M_Anggota a ON a.id_perisai = ak.id_perisai
    LEFT JOIN T_Akun_Role ar ON ar.id_akun = ak.id_akun AND ar.id_role IN (
      SELECT id_role FROM M_Role WHERE modul = 'cms'
    )
    LEFT JOIN M_Role r_cms ON r_cms.id_role = ar.id_role
    LEFT JOIN M_Role r_legacy ON r_legacy.id_role = ak.id_role
  `;

  let akuns: Array<Record<string, unknown>>;
  let countRows: Array<Record<string, unknown>>;

  try {
    [akuns, countRows] = await batchRead([
      {
        sql: `SELECT
                ak.id_akun, ak.id_perisai,
                COALESCE(r_cms.id_role, ak.id_role) AS id_role,
                ak.is_active, ak.created_at,
                a.nama_lengkap, a.email,
                COALESCE(r_cms.nama_role, r_legacy.nama_role) AS nama_role,
                COALESCE(r_cms.label, r_legacy.label) AS role_label
              ${baseFromCms}
              ${whereSqlCms}
              GROUP BY ak.id_akun
              ORDER BY COALESCE(r_cms.id_role, ak.id_role) ASC, ak.id_akun ASC
              LIMIT ? OFFSET ?`,
        args: [...whereArgs, pageSize, skip],
      },
      {
        sql: `SELECT COUNT(DISTINCT ak.id_akun) AS cnt ${baseFromCms} ${whereSqlCms}`,
        args: whereArgs,
      },
    ]);
  } catch {
    const legacyWhereSql = q
      ? `WHERE (ak.id_perisai LIKE ? OR a.nama_lengkap LIKE ? OR a.email LIKE ? OR r.nama_role LIKE ? OR r.label LIKE ?)`
      : "";
    const legacyBaseFrom = `
      FROM M_Akun ak
      LEFT JOIN M_Anggota a ON a.id_perisai = ak.id_perisai
      LEFT JOIN M_Role r ON r.id_role = ak.id_role
    `;
    [akuns, countRows] = await batchRead([
      {
        sql: `SELECT
                ak.id_akun, ak.id_perisai, ak.id_role, ak.is_active, ak.created_at,
                a.nama_lengkap, a.email,
                r.nama_role, r.label AS role_label
              ${legacyBaseFrom}
              ${legacyWhereSql}
              ORDER BY ak.id_role ASC, ak.id_akun ASC
              LIMIT ? OFFSET ?`,
        args: [...whereArgs, pageSize, skip],
      },
      {
        sql: `SELECT COUNT(*) AS cnt ${legacyBaseFrom} ${legacyWhereSql}`,
        args: whereArgs,
      },
    ]);
  }

  const total = Number(countRows[0]?.cnt ?? 0);

  const items = akuns.map((u) => ({
    id: String(u.id_perisai || ""),
    name: String(u.nama_lengkap || "Tanpa Nama"),
    email: String(u.email || "-"),
    role: String(u.nama_role || "GUEST"),
    roleLabel: String(u.role_label || u.nama_role || "Guest"),
    isActive: Boolean(u.is_active),
    createdAt: parseDate(u.created_at as number | null)?.toISOString() || new Date().toISOString(),
    _count: { posts: 0, uploadedMedia: 0 },
  }));

  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getAdminUserById(id: string) {
  const u = await db.query.mAkun.findFirst({
    where: eq(mAkun.idPerisai, id),
    with: {
      anggota: true,
      role: true,
    },
  });

  if (!u) return null;

  let effectiveRole = u.role?.namaRole || "GUEST";
  try {
    const cmsRoleRows = await queryRead<{ nama_role: string }>(
      `SELECT r.nama_role
       FROM T_Akun_Role ar
       JOIN M_Role r ON r.id_role = ar.id_role
       WHERE ar.id_akun = ? AND r.modul = 'cms'
       ORDER BY r.id_role ASC
       LIMIT 1`,
      [u.idAkun]
    );
    if (cmsRoleRows[0]?.nama_role) {
      effectiveRole = cmsRoleRows[0].nama_role;
    }
  } catch {
    // Fallback ke M_Akun.id_role bila DB lokal belum memiliki T_Akun_Role
  }

  return {
    id: u.idPerisai,
    name: u.anggota?.namaLengkap || "Tanpa Nama",
    email: u.anggota?.email || "-",
    role: effectiveRole,
    isActive: Boolean(u.isActive),
    createdAt: parseDate(u.createdAt)?.toISOString() || new Date().toISOString(),
    _count: { posts: 0, uploadedMedia: 0 },
  };
}
