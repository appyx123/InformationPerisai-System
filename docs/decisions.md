# Architecture Decision Records (ADR) — UKM PERISAI UMI

Dokumen ini mencatat keputusan-keputusan teknis fundamental dalam perancangan dan pengembangan InformationPerisai-System.

---

## ADR 001: Next.js App Router sebagai Fondasi Utama
- **Status**: Accepted
- **Konteks**: Sistem membutuhkan portal publik dengan performa tinggi (SEO, SSR/SSG), serta panel admin interaktif untuk pengurus.
- **Keputusan**: Menggunakan Next.js App Router dengan pemisahan route groups:
  - `(public)/` : Rute publik dengan header/footer dan rendering SSR/ISR yang dioptimasi untuk kecepatan & SEO.
  - `admin/(panel)/` : Area terproteksi yang mensyaratkan autentikasi sesi dan RBAC.
- **Konsekuensi**: Kode backend dan frontend berada dalam satu codebase (monorepo terintegrasi), memudahkan pemeliharaan tipe TypeScript ujung ke ujung.

---

## ADR 002: Prisma ORM sebagai Lapisan Akses Basis Data
- **Status**: Accepted
- **Konteks**: Skema relasional yang terstruktur (user, period, department, member, post, opportunity, audit_log) pada sistem PSDM dan web.
- **Keputusan**: Menggunakan Prisma ORM (`prisma/schema.prisma`) sebagai single source of truth skema database, dengan adapter `@prisma/adapter-better-sqlite3` untuk pengembangan lokal (SQLite 3) dan `@prisma/adapter-libsql` untuk produksi Cloudflare Workers (Turso Cloud LibSQL). (Catatan: Usulan awal PostgreSQL telah diarsipkan di `docs/archive/POSTGRESQL_MIGRATION_HISTORY.md`).
- **Konsekuensi**: Type safety penuh saat query database dan integrasi mulus dengan lingkungan serverless edge tanpa TCP pool overhead.

---

## ADR 003: Sentralisasi Izin Melalui Fungsi Tunggal `can()`
- **Status**: Accepted *(Diperluas oleh ADR 012 — Dynamic Granular RBAC `hasPermission()`)*
- **Konteks**: Akses hak istimewa (RBAC) rentan inkonsisten bila diperiksa secara terpencar di setiap komponen atau rute.
- **Keputusan**: Semua pengecekan izin HANYA melalui modul `src/lib/permissions.ts` dengan signature:
  `can(user, action, resource): boolean`
  Tidak diperbolehkan melakukan *hardcoded role check* (`user.role === 'admin'`) langsung di komponen atau server actions tanpa melewati `can()`.
- **Konsekuensi**: Aturan izin dapat diaudit dan diperbarui di satu titik terpusat.

---

## ADR 004: Penyimpanan Media Multi-Driver (Local & S3/R2)
- **Status**: Accepted
- **Konteks**: Sistem perlu fleksibel dijalankan di server mandiri (VPS dengan penyimpanan disk lokal) maupun skala cloud (Cloudflare R2 / AWS S3).
- **Keputusan**: Mengabstraksikan operasi file melalui interface `StorageDriver` (`src/lib/storage/index.ts`) yang berganti otomatis berdasarkan variabel `STORAGE_DRIVER`.
- **Konsekuensi**: Kode aplikasi tidak bergantung pada satu penyedia infrastruktur cloud.

---

## ADR 005: Status Keaktifan Peluang (Opportunities) Dihitung Dinamis
- **Status**: Accepted
- **Konteks**: Peluang lomba, beasiswa, dan seminar memiliki batas waktu pendaftaran (`deadline_at`). Jika mengandalkan flag boolean statis di database, admin harus menutupnya secara manual saat tenggat lewat.
- **Keputusan**: Status `is_open` dihitung secara dinamis dari perbandingan waktu `deadline_at >= NOW() (WITA)`, diimplementasikan di `src/features/opportunities/status.ts`.
- **Konsekuensi**: Status selalu akurat tanpa memerlukan cron job pembaruan status harian.

---

## ADR 006: Zona Waktu Standar WITA (UTC+8)
- **Status**: Accepted
- **Konteks**: Universitas Muslim Indonesia berlokasi di Makassar, Sulawesi Selatan (Waktu Indonesia Tengah).
- **Keputusan**: Semua representasi tanggal dan waktu pada tampilan pengguna dan pelaporan menggunakan format bahasa Indonesia dengan zona waktu WITA (`Asia/Makassar`).
- **Konsekuensi**: Menghindari kebingungan tenggat waktu lomba atau waktu publikasi berita antara pengurus dan mahasiswa.

---

## ADR 007: Basis Data Terpadu PSDM (SQLite & Turso) & Schema Guard
- **Status**: Accepted *(Sebagian digantikan: prefiks `web_*` digantikan skema terpadu `M_*`/`T_*` pada ADR 008 & ADR 009; `PSDM-PORTAL` kini juga memakai skema `M_*`/`T_*`)*
- **Konteks**: Website profil publik harus menggunakan basis data yang sama dengan sistem PSDM (berkas `psdm-db.db` atau klaster Turso LibSQL). Website tidak boleh merusak, mengubah tipe, menghapus, atau memicu migrasi destruktif pada tabel bawaan PSDM (`users`, `departments`, dll).
- **Keputusan**:
  1. Semua tabel baru khusus website menggunakan awalan `web_` (contoh: `web_posts`, `web_work_programs`, `web_opportunities`).
  2. Prisma digunakan sebagai query client via adapter `@prisma/adapter-better-sqlite3` dan `@prisma/adapter-libsql`.
  3. Dilarang menjalankan `prisma migrate dev` atau `db push` destruktif. Seluruh perubahan skema dikawal oleh `node db/guard.mjs` dan skrip SQL aditif di `db/migrations/`.
- **Konsekuensi**: Data fungsionaris PSDM terlindungi secara mutlak (read-only dari sisi CMS publik) tanpa risiko kehilangan data saat pembaruan fitur website.
 
---
 
## ADR 008: Skema Komprehensif 2026/2027 (M_* & T_*) dengan Autentikasi Berbasis PRN
- **Status**: Accepted *(Diperbarui: format hash `scrypt` digantikan PBKDF2-SHA256 97-karakter standar PSDM pada ADR 011)*
- **Konteks**: Organisasi UKM PERISAI UMI membutuhkan standarisasi data menyeluruh yang mencakup data akademik fungsionaris (NIM, Fakultas, Jurusan, TTL), media sosial, hobi, peran fungsionaris per periode aktif, program kerja, keuangan, publikasi berita, dan akun login menggunakan Nomor Registrasi Perisai (PRN).
- **Keputusan**:
  1. Menerapkan konvensi tabel 21 relasional:
     - Tabel Master (`M_*`): `M_Fakultas`, `M_Jurusan`, `M_Departemen`, `M_Jabatan`, `M_Periode`, `M_Role`, `M_Anggota`, `M_Akun`.
     - Tabel Transaksi (`T_*`): `T_Sesi`, `T_Kepengurusan`, `T_Proker`, `T_Berita`, `T_Kompetisi`, `T_Prestasi`, `T_Keuangan`, `T_Pesan_Masuk`, `T_Pengaturan`, `T_Audit_Log`, `T_Media`.
  2. Menggunakan `id_perisai` (PRN) sebagai ID primer pada `M_Anggota` dan username unik pada `M_Akun`.
  3. Menggunakan format hash `scrypt` (`salt:hexKey`) dengan mekanisme migrasi transparan otomatis dari seed hash legacy SHA-256 (`perisai2026`) saat login berhasil.
  4. Menyinkronkan model ke Prisma ORM (`prisma/schema.prisma`) dan menghubungkan query publik profil organisasi langsung ke `T_Kepengurusan`.
- **Konsekuensi**: Arsitektur data menjadi sangat modular, mudah diserah-terimakan ke divisi PSDM, aman secara kriptografi, dan siap untuk ekspansi sistem keanggotaan jangka panjang.


---

## ADR 009: Konsolidasi Skema Basis Data & Penyesuaian Nomenklatur Organisasi
- **Status**: Accepted
- **Konteks**: Berdasarkan hasil evaluasi struktur data dan organisasi UKM PERISAI UMI (Revisi Oktober 2026), beberapa tabel berlebih digabungkan untuk menyederhanakan arsitektur dan mencerminkan struktur organisasi yang sebenarnya.
- **Keputusan**:
  1. **Penggabungan Tabel Foto**:
     - `T_Berita_Foto` digabung langsung ke kolom `foto_dokumentasi` pada `T_Berita` (JSON Array / multi-URL).
     - `T_Proker_Dokumentasi` digabung langsung ke kolom `foto_dokumentasi` pada `T_Proker`.
  2. **Penghapusan Tabel Berlebih**:
     - `T_Galeri` dihapus; aset media dikelola terpadu via `T_Media` dan lampiran dokumentasi proker/berita.
     - `T_Statistik` dihapus; seluruh metrik beranda (Pengurus Aktif, Departemen, Prestasi Ilmiah, Proker/Karya) dihitung dinamis secara *real-time* dari record aktual database (`prisma.tKepengurusan.count`, `prisma.mDepartemen.count`, `prisma.tPrestasi.count`, `prisma.tProker.count`).
  3. **Penghapusan SQL Views**: Seluruh 17 SQL views & triggers dihapus sementara untuk menjaga skema tetap ramping dan murni berorientasi tabel fisik (`psdm-db.db` & Turso LibSQL).
  4. **Penegakan Struktur Baku Organisasi (Tanpa Istilah "BPH")**: Menegaskan bahwa di UKM PERISAI UMI tidak ada istilah "BPH". Struktur baku terdiri dari Pengarah/Pengawas (Pembina & DPO), Pimpinan Utama (Ketua Umum), Pimpinan Sekretariat & Keuangan (Sekretaris Umum & Bendahara Umum), Kepala Departemen (6 Kadep), Staf Ahli, dan Anggota Biasa.
- **Konsekuensi**: Skema database lebih ringkas (21 tabel fisik bersih), tidak ada redundansi tabel foto terpisah, performa query agregasi realtime akurat tanpa mismatch counter statistik, dan representasi struktur fungsionaris akurat 100%.

---

## ADR 010: Deployment Edge di Cloudflare Workers (OpenNext), R2 ISR Cache & Same-Origin Media Proxy
- **Status**: Accepted
- **Konteks**: Model deployment VPS mandiri (Systemd + Caddy) digantikan arsitektur serverless edge agar lebih hemat biaya, tahan lonjakan trafik, dan bebas pemeliharaan server Linux. Selain itu, akses langsung ke domain `*.r2.dev` berisiko terblokir/CORS dan revalidasi ISR lintas datacenter perlu instan saat admin mengubah konten.
- **Keputusan**:
  1. Menjalankan Next.js 16 di **Cloudflare Workers** (`perisai-info-web`) via `@opennextjs/cloudflare` dengan domain produksi **`https://perisaiumi.web.id`** (`www.perisaiumi.web.id`).
  2. Menggunakan `r2IncrementalCache` (bucket `perisai-next-cache`) + `memoryQueue` pada `open-next.config.ts`, serta memicu revalidasi ISR sinkron instan lewat `WORKER_SELF_REFERENCE` + header `x-prerender-revalidate` (`src/lib/revalidate.ts`).
  3. Menyajikan media R2 melalui proxy same-origin `GET /api/media/file/[...key]` (`Cache-Control: public, max-age=31536000, immutable` + `ETag`) serta mengompresi unggahan gambar menjadi WebP di sisi klien (`MediaPicker.tsx`).
- **Konsekuensi**: Zero server maintenance, pembaruan konten CMS langsung konsisten secara global tanpa stale cache, dan aset media aman di bawah origin utama.

---

## ADR 011: Isolasi Per-Request PrismaClient, Turso Hrana HTTP Pipeline & Hash PBKDF2-SHA256 Standar PSDM
- **Status**: Accepted
- **Konteks**: Di runtime Cloudflare Workers (`workerd`), berbagi satu instance `PrismaClient` / `@prisma/adapter-libsql` lintas request menyebabkan deadlock mutex dan Cloudflare Error `1101` (cross-request I/O), sedangkan `Promise.all()` pada Prisma LibSQL berjalan sekuensial. Selain itu, `scryptSync` melampaui batas CPU Workers Free Tier dan berbeda dengan format hash `PSDM-PORTAL`.
- **Keputusan**:
  1. Mengisolasi 1 `PrismaClient` (`@prisma/client/edge` + `@prisma/adapter-libsql/web`) per `ExecutionContext` menggunakan `WeakMap` di `src/lib/db.ts`.
  2. Menyediakan helper stateless `batchRead()` dan `queryRead()` langsung ke Turso Hrana HTTP `POST /v2/pipeline` agar banyak query `SELECT` halaman publik/dasbor/sesi selesai dalam 1 HTTP roundtrip.
  3. Menstandarkan `hashPassword()` dan `verifyPassword()` (`src/lib/auth.ts`) ke format **97-karakter standar PSDM** (`<32-hex salt>:<64-hex key>`, Web Crypto PBKDF2-HMAC-SHA256 `100.000` iterasi), sembari mempertahankan verifikasi backward-compatible untuk format `pbkdf2$...`, legacy `salt:key`, dan auto re-hash dari legacy SHA-256.
- **Konsekuensi**: Latensi baca turun drastis tanpa Error `1101`, dan kredensial `M_Akun` 100% interoperabel antara `InformationPerisai-System` dan `PSDM-PORTAL`.

---

## ADR 012: Dynamic Granular RBAC (33 Kunci Izin) & Decoupling Modul Keuangan
- **Status**: Accepted
- **Konteks**: Pengecekan peran statis (`super_admin`, `editor`) kurang fleksibel untuk struktur kepengurusan UKM PERISAI UMI yang memiliki tupoksi berbeda antar-Pengurus Inti dan 6 Kepala Departemen. Di sisi lain, pembukuan keuangan kas membutuhkan aplikasi mandiri tersendiri.
- **Keputusan**:
  1. Menerapkan taksonomi **33 kunci izin granular** di 10 domain (`src/types/permissions.ts`) yang dapat dikonfigurasi dinamis per peran pada kolom `M_Role.permissions` melalui `/admin/roles`, dievaluasi via `hasPermission(user, key, context)` dengan isolasi batas departemen (*Department Boundary Check*).
  2. Mempertahankan `can()` hanya untuk kompatibilitas ke belakang.
  3. Memisahkan (*decouple*) seluruh UI dan aksi modul keuangan ke aplikasi standalone, sementara tabel `T_Keuangan` tetap dipertahankan di skema database bersama Turso.
- **Konsekuensi**: Pengurus Inti dan tiap Kadep memiliki hak akses presisi sesuai tupoksi tanpa hardcode ulang, dan interoperabilitas database keuangan tetap terjaga.


