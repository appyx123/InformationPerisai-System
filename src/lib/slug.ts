import { and, eq, ne } from "drizzle-orm";
import db, { tBerita, tKompetisi, tProker, mDepartemen } from "@/lib/db";

/**
 * Mengubah string teks menjadi slug yang ramah URL (lowercase, strip, bebas karakter khusus).
 */
export function slugify(text: string): string {
  if (!text) return "";

  return text
    .toString()
    .toLowerCase()
    .trim()
    .normalize("NFD") // Pisahkan diakritik
    .replace(/[\u0300-\u036f]/g, "") // Hapus diakritik
    .replace(/[^a-z0-9\s-]/g, "") // Hapus karakter non-alfanumerik kecuali spasi dan strip
    .replace(/[\s_]+/g, "-") // Ganti spasi dan underscore dengan strip
    .replace(/-+/g, "-") // Ganti beberapa strip berturut-turut menjadi satu strip
    .replace(/^-+|-+$/g, ""); // Pangkas strip di awal dan akhir
}

export type SlugSupportedModel =
  | "tBerita"
  | "tKompetisi"
  | "tProker"
  | "mDepartemen";

async function slugExists(
  model: SlugSupportedModel,
  candidate: string,
  excludeId?: number
): Promise<boolean> {
  switch (model) {
    case "tBerita": {
      const cond = excludeId
        ? and(eq(tBerita.slug, candidate), ne(tBerita.idBerita, excludeId))
        : eq(tBerita.slug, candidate);
      const rows = await db
        .select({ slug: tBerita.slug })
        .from(tBerita)
        .where(cond)
        .limit(1);
      return rows.length > 0;
    }
    case "tKompetisi": {
      const cond = excludeId
        ? and(
            eq(tKompetisi.slug, candidate),
            ne(tKompetisi.idKompetisi, excludeId)
          )
        : eq(tKompetisi.slug, candidate);
      const rows = await db
        .select({ slug: tKompetisi.slug })
        .from(tKompetisi)
        .where(cond)
        .limit(1);
      return rows.length > 0;
    }
    case "tProker": {
      const cond = excludeId
        ? and(eq(tProker.slug, candidate), ne(tProker.idProker, excludeId))
        : eq(tProker.slug, candidate);
      const rows = await db
        .select({ slug: tProker.slug })
        .from(tProker)
        .where(cond)
        .limit(1);
      return rows.length > 0;
    }
    case "mDepartemen": {
      const cond = excludeId
        ? and(
            eq(mDepartemen.slug, candidate),
            ne(mDepartemen.idDepartemen, excludeId)
          )
        : eq(mDepartemen.slug, candidate);
      const rows = await db
        .select({ slug: mDepartemen.slug })
        .from(mDepartemen)
        .where(cond)
        .limit(1);
      return rows.length > 0;
    }
  }
}

/**
 * Menghasilkan slug unik untuk model database yang ditentukan.
 * Jika terdapat duplikasi / collision akibat postingan dengan judul sama,
 * fungsi ini menambahkan suffix numerik/acak secara aman untuk mencegah DB constraint violation.
 *
 * @param model       - Nama tabel target (tBerita | tKompetisi | tProker | mDepartemen)
 * @param text        - Teks dasar (judul artikel, nama proker, nama departemen)
 * @param excludeId   - ID numerik entitas saat ini jika sedang melakukan UPDATE (agar tidak conflict dengan dirinya sendiri)
 */
export async function generateUniqueSlug(
  model: SlugSupportedModel,
  text: string,
  excludeId?: number
): Promise<string> {
  const baseSlug = slugify(text) || "konten";
  let candidate = baseSlug;

  try {
    const exists = await slugExists(model, candidate, excludeId);
    if (!exists) {
      return candidate;
    }

    // Jika terjadi collision (judul kembar), tambahkan short random suffix
    const randomSuffix = Math.random().toString(36).substring(2, 6);
    candidate = `${baseSlug}-${randomSuffix}`;

    const secondExists = await slugExists(model, candidate, excludeId);
    if (secondExists) {
      // Fallback timestamp untuk collision ganda ekstrim
      return `${baseSlug}-${Date.now().toString(36)}`;
    }

    return candidate;
  } catch {
    // Fallback aman jika query lookup mengalami gangguan
    return `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  }
}
