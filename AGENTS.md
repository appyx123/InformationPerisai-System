<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# UKM PERISAI UMI - Project Specifications & Guidelines

Referensi spesifikasi produk awal didefinisikan di [`docs/perisai-umi-spec.json`](./docs/perisai-umi-spec.json). Untuk kondisi arsitektur dan implementasi produksi terkini (Cloudflare Workers via OpenNext di `perisaiumi.web.id`, database bersama **Turso Cloud LibSQL** dengan skema 21 tabel `M_*`/`T_*`, Dynamic Granular RBAC 33 kunci izin, dan autentikasi PBKDF2-SHA256 97-karakter kompatibel PSDM), setiap agen pengembang wajib merujuk pada:

- [`docs/decisions.md`](./docs/decisions.md) — Architecture Decision Records (ADR 001 – ADR 012)
- [`docs/DATABASE_TURSO.md`](./docs/DATABASE_TURSO.md) — Kamus data 21 tabel, indeks, pipeline Turso, dan aturan shared database bersama `PSDM-PORTAL` & `KOMPRES_Portal`
- [`docs/ADMIN_GUIDE.md`](./docs/ADMIN_GUIDE.md) — Peta 13 modul CMS, matriks RBAC, dan validasi input
- [`docs/operations.md`](./docs/operations.md) — SOP deployment Cloudflare Workers, secrets, backup/restore Turso, dan serah-terima kepengurusan

**Aturan Penting**:
- Database Turso dibagi bersama `PSDM-PORTAL` (`psdmperisai.online`) dan `KOMPRES_Portal`. Dilarang menjalankan migrasi destruktif (`DROP TABLE`, `prisma migrate reset`, `db push --force-reset`) atau mengubah tabel eksklusif PSDM (`T_Kegiatan`, `T_Absensi`, `T_Izin_Kegiatan`, `T_Sesi_PDH`, dll.).
- Jangan pernah menyalin rahasia/kredensial ke kode sumber atau dokumentasi. Gunakan environment variables / `wrangler secret put`.
