# InformationPerisai-System — UKM PERISAI UMI

<p align="center">
  <img src="public/logoperisaidengantulisan.webp" alt="UKM PERISAI UMI" width="220" />
</p>

<p align="center">
  <strong>Pusat Pengembangan Riset Mahasiswa — Universitas Muslim Indonesia</strong><br />
  Portal Resmi Informasi Publik & Content Management System (CMS) Organisasi — <a href="https://perisaiumi.web.id">perisaiumi.web.id</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.3-black?logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19-blue?logo=react" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-blue?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?logo=tailwind-css" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma" alt="Prisma" />
  <img src="https://img.shields.io/badge/Database-Turso%20LibSQL%20%7C%20SQLite-008080?logo=sqlite" alt="Database" />
  <img src="https://img.shields.io/badge/Deployment-Cloudflare%20Workers%20(OpenNext)-F38020?logo=cloudflare" alt="Deployment" />
</p>

---

## 📌 Ringkasan Proyek

**InformationPerisai-System** adalah platform digital komprehensif untuk **UKM PERISAI UMI** (Pusat Pengembangan Riset Mahasiswa Universitas Muslim Indonesia). Sistem ini dibangun untuk memenuhi dua kebutuhan strategis:

1. **Portal Publik**: Menampilkan profil organisasi, karya ilmiah, liputan kegiatan, publikasi program kerja departemen, direktori kepengurusan, serta peluang lomba/kompetisi akademik secara interaktif dan elegan.
2. **Panel Admin (CMS)**: Menyediakan dashboard internal yang intuitif bagi fungsionaris dan pengurus organisasi untuk mengelola seluruh konten, galeri, statistik, peluang kompetisi, dan pesan masuk tanpa perlu menyentuh kode program.

---

## 🎨 Identitas Visual & Estetika Antarmuka

Website dirancang dengan konsep **Dark Luxury & Scientific Prestige** yang mencerminkan marwah lembaga riset mahasiswa:
- **Warna Utama**: Emas Hangat (`#FFB22C`), Emas Lembut (`#FFC85A`).
- **Warna Latar & Permukaan**: Hitam Elegan (`#1b1b1f`), Abu-abu Permukaan Kaca (`#2b2b31`).
- **Desain Imersif**: Bebas scrollbar visual bawaan peramban (*no scrollbar, pure edge-to-edge flow*), efek glow celestial keemasan, konstelasi bintang interaktif, dan looping marquee tanpa henti.
- **Responsif Penuh**: Tata letak desktop yang lapang (~skala 120%) bersanding dengan antarmuka mobile yang rapi, ergonomis, dan terpusat (*center-aligned*).

---

## 🚀 Fitur Utama

### 1. Portal Publik (`/`)
- **Hero Section Dinamis**: Headline riset universitas, maskot resmi fungsionaris (tampil di desktop, adaptif di mobile), serta tombol aksi cepat.
- **Video Profile Interaktif**: Showcase video profil resmi organisasi terintegrasi YouTube.
- **Showcase Program Kerja**: Tab dan poster visual interaktif memuat program kerja unggulan di setiap departemen.
- **Statistik & Inovator**: Metrik pencapaian organisasi (prestasi, total alumni, fungsionaris aktif, dan tahun dedikasi).
- **Perisai News (Marquee Loop & `/kabar`)**: Liputan berita, agenda, dan artikel ilmiah yang berjalan otomatis dengan animasi putar halus (*hover to pause*), dapat diakses juga melalui alias `/activity`.
- **Info Lomba & Kompetisi (Marquee Loop & `/peluang`)**: Direktori peluang riset, PKM, inovasi, dan lomba mahasiswa dengan penanda kategori serta tenggat waktu dinamis, dapat diakses juga melalui alias `/competition`.
- **Perisai Store**: Etalase merchandise & kontak pemesanan resmi organisasi yang terhubung ke pengaturan kontak/store di database.
- **Halaman Profil Organisasi (`/tentang`, alias `/about`)**: Sub-halaman Sejarah (`/tentang/sejarah`), Visi & Misi (`/tentang/visi-misi`), Sumber Daya & Departemen (`/tentang/sumber-daya`), serta Bagan Struktur Kepengurusan (`/tentang/struktur`).
- **Formulir Kontak & Kemitraan (`/kontak`)**: Saluran komunikasi langsung bagi mahasiswa dan calon mitra kolaborasi dengan proteksi Cloudflare Turnstile dan rate limiting (3 pesan/15 menit per email).

### 2. Panel Manajemen Internal / CMS (`/admin`)
- **Autentikasi & Sesi Aman (`/admin/login`)**: Sesi opaque token di tabel `T_Sesi` melalui cookie HTTP-only `perisai_session_id` (berlaku 7 hari), proteksi Cloudflare Turnstile, dan rate limiting (10 percobaan/menit per IP).
- **Dasbor Pengurus (`/admin`)**: Ringkasan statistik real-time (postingan, proker, peluang, pesan belum dibaca), berita terkini, dan peluang mendekati tenggat.
- **Manajemen Berita & Artikel (`/admin/posts`)**: Rich Text Editor aman (`sanitize-html`), slug generator otomatis, kategori, status draft/published/archived, unggulan, dan unggah thumbnail.
- **Manajemen Program Kerja (`/admin/work-programs`)**: Pengelolaan program tahunan berdasarkan departemen dan periode kepengurusan.
- **Manajemen Peluang / Lomba (`/admin/opportunities`)**: Publikasi kompetisi, beasiswa, seminar, dan magang dengan kalkulasi otomatis status `is_open` berdasarkan tenggat waktu WITA.
- **Manajemen Departemen (`/admin/departments`)**: Pengelolaan profil, visi, misi, urutan, dan foto grup departemen.
- **Manajemen Fungsionaris & Anggota (`/admin/members`)**: Pencatatan struktur pengurus per periode lengkap dengan foto dan jabatan.
- **Manajemen Periode Kepengurusan (`/admin/periods`)**: Kontrol transisi periode aktif organisasi.
- **Galeri & Media Manager (`/admin/gallery`)**: Multi-file upload ke Cloudflare R2 / disk lokal (`T_Media`) dengan kompresi WebP otomatis di browser dan proxy same-origin (`/api/media/file/[...key]`).
- **Pengaturan Situs (`/admin/settings`)**: Pengelolaan video profil YouTube, statistik beranda, identitas/sejarah/visi-misi, kontak, dan tautan store di tabel `T_Pengaturan`.
- **Kotak Masuk Pesan (`/admin/inbox`)**: Manajemen pesan dari formulir kontak publik lengkap dengan penanda status dibaca dan tombol balas email.
- **Audit Logging Terpusat (`/admin/audit-log`)**: Jejak rekam aktivitas pengurus dalam mengubah data (`T_Audit_Log`).
- **Manajemen Pengguna & Peran RBAC Dinamis (`/admin/users`, `/admin/roles`)**: Pengelolaan akun pengurus (`SUPER_ADMIN`, `ADMIN`, `EDITOR`, maupun peran kustom) dengan **33 kunci izin granular** di 10 domain dan isolasi batas departemen.

### 3. Keamanan & Integritas Basis Data Terpadu (Turso Cloud LibSQL & SQLite Lokal)
- **Berbagi Basis Data dengan PSDM & KOMPRES**: Sistem ini terhubung ke satu database **Turso Cloud LibSQL** bersama ekosistem UKM PERISAI UMI (`PSDM-PORTAL` di `psdmperisai.online` dan `KOMPRES_Portal`), serta mendukung fallback `psdm-db.db` lokal untuk development offline.
- **Skema Komprehensif 21 Tabel Fisik (`M_*` & `T_*`)**: Seluruh master referensi dan transaksi aplikasi ini dipetakan ke 21 model Prisma (`prisma/schema.prisma`, sesuai ADR 008 & ADR 009):
  - **9 Tabel Master (`M_*`)**: `M_Fakultas`, `M_Jurusan`, `M_Departemen`, `M_Jabatan`, `M_Periode`, `M_Role`, `M_Pembina`, `M_Anggota`, `M_Akun`.
  - **12 Tabel Transaksi & Konten (`T_*`)**: `T_Sesi`, `T_Kepengurusan`, `T_Proker`, `T_Berita`, `T_Kompetisi`, `T_Prestasi`, `T_Prestasi_Anggota`, `T_Keuangan`, `T_Pesan_Masuk`, `T_Pengaturan`, `T_Audit_Log`, `T_Media`.
- **Kepengurusan Riil Periode 2026–2027**: 42 fungsionaris aktif (Pengurus Inti dan 6 departemen) terdata lengkap di `M_Anggota` dan `T_Kepengurusan`, tersinkronisasi langsung ke tampilan publik profil organisasi.
- **Autentikasi Berbasis PRN (ID PERISAI)**: Login menggunakan ID PERISAI (mis. `PRN0238` / `PRN 0238`) atau email di `M_Anggota` + `M_Akun`. Kata sandi di-hash menggunakan format standar PSDM **97-karakter PBKDF2-HMAC-SHA256** (`100.000` iterasi via Web Crypto API) dengan migrasi otomatis (*auto re-hash*) dari hash legacy SHA-256 saat login berhasil.
- **Tabel Eksklusif PSDM Terlindungi**: 13 tabel khusus `PSDM-PORTAL` (`T_Kegiatan`, `T_Absensi`, `T_Izin_Kegiatan`, `T_Sesi_PDH`, `T_Catatan_PDH`, `T_WA_Broadcast`, dll.) berada di database bersama dan tidak boleh dimodifikasi oleh CMS publik. Lihat [`docs/DATABASE_TURSO.md`](./docs/DATABASE_TURSO.md) untuk rincian proteksi dan status `db/guard.mjs`.
- **Schema Safety Guard (`db/guard.mjs`)**: Validator skema SQL untuk mencegah eksekusi perintah destruktif (`DROP TABLE`, `DROP COLUMN`, `ALTER TABLE` berbahaya).

---

## 🛠️ Tech Stack & Ekosistem

| Lapisan | Teknologi | Deskripsi |
| :--- | :--- | :--- |
| **Framework** | [Next.js 16.3](https://nextjs.org/) (App Router) | React 19.2, Server Components, Server Actions, R2 ISR Cache |
| **Bahasa** | [TypeScript 5](https://www.typescriptlang.org/) | Strict mode, End-to-end type safety |
| **Styling** | [Tailwind CSS v4.3](https://tailwindcss.com/) + CSS3 | Utility-first CSS, CSS Keyframes animation, Custom Design System |
| **ORM & Database** | [Prisma 7.10](https://www.prisma.io/) + Turso LibSQL / SQLite | `@prisma/adapter-libsql/web`, Turso Hrana HTTP `v2/pipeline` (`batchRead`), dan `@prisma/adapter-better-sqlite3` (lokal) |
| **Validasi** | [Zod v4.6](https://zod.dev/) | Skema validasi runtime pada form & server actions |
| **Otorisasi (RBAC)** | Dynamic Granular RBAC (`hasPermission()` + `can()`) | 33 kunci izin di 10 domain (`src/lib/permissions.ts`, `M_Role.permissions`) |
| **Penyimpanan Media**| Multi-Driver Storage + Same-Origin Proxy | Cloudflare R2 (`@aws-sdk/client-s3`) & disk lokal (`public/uploads`), disajikan via `/api/media/file/[...key]` |
| **Anti-Bot & Keamanan**| Cloudflare Turnstile + `sanitize-html` | Proteksi login & formulir kontak, sanitasi HTML bebas XSS |
| **Infrastruktur** | [Cloudflare Workers](https://workers.cloudflare.com/) via OpenNext | `@opennextjs/cloudflare`, R2 ISR cache (`perisai-next-cache`), domain `perisaiumi.web.id` (Tanpa Docker) |

---

## 📋 Prasyarat Sistem

Sebelum memasang dan menjalankan proyek secara lokal, pastikan telah terinstal:
- **Node.js**: Versi `>= 20.x` (disarankan Node.js 20 LTS atau 22 LTS)
- **Package Manager**: `npm` (bawaan Node.js) atau `pnpm`
- **Git**: Untuk manajemen versi repositori
- **Kompilator Native C++** *(khusus Windows/Linux untuk build better-sqlite3 jika diperlukan)*

---

## 🚀 Panduan Memulai Cepat (Local Setup)

### 1. Kloning Repositori
```bash
git clone https://github.com/PERISAI-UMI/InformationPerisai-System.git
cd InformationPerisai-System
```

### 2. Pasang Dependensi
```bash
npm install
```

### 3. Konfigurasi Lingkungan (.env)
Salin berkas template lingkungan ke `.env`:
```bash
cp .env.example .env
```
Sesuaikan konfigurasi pada file `.env`. Untuk pengembangan lokal menggunakan basis data SQLite:
```env
# Database SQLite Lokal (file psdm-db.db di root proyek)
DATABASE_URL="file:./psdm-db.db"

# Kunci Rahasia Sesi (Generate string acak aman)
AUTH_SECRET="ganti-dengan-string-rahasia-panjang-dan-acak-32-karakter"

# Driver Penyimpanan Media (local atau s3)
STORAGE_DRIVER="local"

# URL Publik Aplikasi
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

> **Catatan Penggunaan Turso Cloud:** Jika menggunakan database Turso yang terdistribusi, tambahkan variabel:
> ```env
> TURSO_DATABASE_URL="libsql://your-db.turso.io"
> TURSO_AUTH_TOKEN="your-turso-auth-token"
> ```

### 4. Generate Prisma Client & Persiapan Database
Skema 21 tabel didefinisikan di `prisma/schema.prisma` dan berkas DDL manual `db/migrations/002_complete_perisai_schema.sql`:
```bash
# 1. Generate Prisma Client (21 model data)
npx prisma generate

# 2. (Opsional untuk DB lokal baru) Terapkan DDL 21 tabel ke SQLite lokal
# sqlite3 psdm-db.db < db/migrations/002_complete_perisai_schema.sql

# 3. (Opsional) Uji koneksi Turso Cloud & Cloudflare R2
npm run test:connections
```

> **Catatan**: Skrip seed/reset lokal (`prisma/seed*.ts`, `scripts/*seed*`, `scripts/*-turso.mjs`) sengaja tidak di-commit ke Git (`.gitignore`) demi keamanan. Lihat [`docs/DATABASE_TURSO.md`](./docs/DATABASE_TURSO.md) untuk panduan migrasi aditif dan indeks Turso.

### 5. Jalankan Development Server
```bash
npm run dev
```

Buka peramban Anda dan kunjungi:
- **Portal Publik**: [http://localhost:3000](http://localhost:3000)
- **Struktur Organisasi**: [http://localhost:3000/tentang/struktur](http://localhost:3000/tentang/struktur)
- **Panel Admin**: [http://localhost:3000/admin](http://localhost:3000/admin)

---

## 📜 Daftar Perintah (Available Scripts)

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan Next.js development server pada port 3000 |
| `npm run build` | Menjalankan `prisma generate` lalu kompilasi bundel Next.js (`--webpack`) |
| `npm run build:worker` | Membangun aplikasi Next.js dan membundel worker Cloudflare via OpenNext |
| `npm run deploy` | Build produksi (`NEXT_PUBLIC_APP_URL=https://perisaiumi.web.id`) dan deploy ke Cloudflare Workers via Wrangler |
| `npm run start` | Menjalankan server Next.js lokal dalam mode produksi |
| `npm run typecheck` | Memeriksa tipe TypeScript secara ketat (`tsc --noEmit`) |
| `npm run lint` | Menjalankan audit kualitas kode menggunakan ESLint |
| `npm test` | Menjalankan seluruh rangkaian automated unit tests (`tests/*.test.ts`) |
| `npm run test:connections` | Menguji konektivitas Turso LibSQL & Cloudflare R2 |
| `npm run check:infra` | Diagnostik 4 komponen infrastruktur (Turso, R2 CDN, R2 S3 API, Turnstile) |
| `npm run secrets:setup` | Mendaftarkan secrets dari `.env`/`.dev.vars` ke Cloudflare Workers via Wrangler |
| `node db/guard.mjs sql <path>` | Memeriksa apakah file SQL aman dan tidak melanggar aturan proteksi skema |
| `node db/guard.mjs live` | Memeriksa integritas snapshot tabel terlindungi pada SQLite lokal |

---

## 📂 Struktur Direktori Proyek

```plaintext
InformationPerisai-System/
├── audit/                      # Laporan audit arsitektur historis
│   └── AUDIT_REPORT.md
├── db/                         # Skrip keamanan basis data dan migrasi aditif
│   ├── guard.mjs               # Validator pengawal skema (mencegah modifikasi destruktif)
│   ├── README.md               # Ringkasan skema database & operasional
│   ├── migrations/             # Berkas SQL skema DDL
│   │   └── 002_complete_perisai_schema.sql # Skema tunggal komprehensif 21 tabel (M_* & T_*)
│   └── protected-schema.snapshot.json      # Snapshot tabel terlindungi PSDM
├── docs/                       # Dokumentasi teknis, panduan admin, dan ADR
│   ├── ADMIN_GUIDE.md          # Panduan lengkap 13 modul Panel Admin & validasi input
│   ├── DATABASE_TURSO.md       # Kamus data lengkap 21 tabel, ERD, indeks & operasional Turso
│   ├── decisions.md            # Architecture Decision Records (ADR 001 – ADR 012)
│   ├── operations.md           # SOP Backup, Restore, Deployment Workers & Serah-Terima
│   ├── perisai-umi-spec.json   # Spesifikasi produk awal proyek
│   └── archive/                # Arsip dokumentasi historis (migrasi PostgreSQL)
├── prisma/                     # Konfigurasi Prisma ORM
│   └── schema.prisma           # Pemetaan skema 21 tabel relasional M_* dan T_*
├── public/                     # Aset statis publik (logo .webp, maskot, ikon, font)
├── scripts/                    # Skrip utilitas infrastruktur & diagnostik
│   ├── check-infra.ts          # Diagnostik Turso, R2 CDN, R2 API, dan Turnstile
│   ├── setup-secrets.sh        # Helper pendaftaran Wrangler secrets
│   ├── test-connections.ts     # Uji koneksi Turso & R2
│   └── verify-all-db.mjs       # Verifikasi konsistensi tabel SQLite lokal vs Turso
├── src/                        # Kode sumber aplikasi utama
│   ├── app/                    # Next.js App Router
│   │   ├── (public)/           # Rute publik (Beranda, Tentang, Kabar, Peluang, Kontak)
│   │   ├── admin/              # Rute terproteksi Panel CMS Pengurus (`/admin/login` & `(panel)`)
│   │   ├── api/                # Endpoint API (`auth/[...all]`, `health`, `media`, `media/file/[...key]`)
│   │   ├── globals.css         # Desain global Tailwind v4 & utilitas visual
│   │   ├── layout.tsx          # Root HTML layout & font loader
│   │   ├── robots.ts           # Generator `robots.txt` statis
│   │   └── sitemap.ts          # Generator `sitemap.xml` statis
│   ├── components/             # Komponen UI bersama (`common/`, `editor/`, `layout/`, `ui/`)
│   ├── features/               # Modul domain (Action, Query, Schema, Component)
│   │   ├── about/              # Profil organisasi
│   │   ├── audit/              # Jejak audit aktivitas admin
│   │   ├── dashboard/          # Ringkasan statistik dasbor admin
│   │   ├── departments/        # Profil dan deskripsi departemen
│   │   ├── gallery/            # Galeri & media manager (`T_Media`)
│   │   ├── inbox/              # Pesan masuk formulir kontak (`T_Pesan_Masuk`)
│   │   ├── members/            # Fungsionaris dan struktur kepengurusan (`T_Kepengurusan`)
│   │   ├── opportunities/      # Lomba, kompetisi, beasiswa, dan peluang (`T_Kompetisi`)
│   │   ├── periods/            # Periode kepengurusan tahunan (`M_Periode`)
│   │   ├── posts/              # Artikel, liputan, dan berita organisasi (`T_Berita`)
│   │   ├── roles/              # Manajemen peran & RBAC dinamis (`M_Role`)
│   │   ├── settings/           # Konfigurasi situs & statistik beranda (`T_Pengaturan`)
│   │   ├── users/              # Akun pengurus (`M_Akun`)
│   │   └── work-programs/      # Program kerja departemen (`T_Proker`)
│   ├── lib/                    # Utilitas inti (`auth.ts`, `db.ts`, `permissions.ts`, `revalidate.ts`, `storage/`, `turnstile.ts`, `sanitize.ts`, dll.)
│   └── types/                  # Definisi tipe TypeScript & 33 kunci izin (`permissions.ts`)
├── tests/                      # 10 file unit & integration test (19 test cases)
├── next.config.ts              # Konfigurasi Next.js (rewrites, redirects, security headers)
├── open-next.config.ts         # Konfigurasi OpenNext Cloudflare (R2 ISR cache & memory queue)
└── wrangler.jsonc              # Manifest Cloudflare Workers (`perisai-info-web`, domain `perisaiumi.web.id`)
```

---

## 🧪 Pengujian Otomatis (Automated Testing)

Sistem dilengkapi **10 file pengujian** (19 test cases) menggunakan Node.js Test Runner via `tsx`:
```bash
npm test
```

Materi pengujian mencakup:
- **`auth-rehash-turnstile.test.ts`**: Verifikasi hashing PBKDF2-SHA256 97-karakter standar PSDM, kompatibilitas format legacy, dan verifikasi Cloudflare Turnstile.
- **`health-api.test.ts`**: Diagnostik endpoint `GET /api/health`.
- **`opportunities-status.test.ts`**: Kalkulasi dinamis penutupan otomatis peluang lomba saat batas deadline lewat (zona WITA).
- **`permissions.test.ts`**: Verifikasi RBAC (`SUPER_ADMIN`, `ADMIN`, `EDITOR`), izin dinamis `hasPermission()`, dan isolasi departemen Kadep.
- **`revalidate.test.ts`**: Ekspansi alias rute publik dan revalidasi R2 ISR melalui `WORKER_SELF_REFERENCE`.
- **`sanitize.test.ts`**: Sanitasi HTML anti-XSS pada konten artikel.
- **`slug.test.ts`**: Generasi dan sanitasi URL slug ramah SEO.
- **`storage-r2.test.ts`**: Seleksi driver storage, upload/delete S3/R2, dan normalisasi URL proxy same-origin.
- **`turso-db.test.ts`**: Pengujian koneksi/konfigurasi database Turso.
- **`visibility.test.ts`**: Menjamin postingan *draft*/*archived* tidak bocor ke publik dan hanya anggota periode aktif yang tampil.

---

## 🌐 Deployment Produksi (Cloudflare Workers)

Aplikasi di-deploy ke **Cloudflare Workers** (`perisai-info-web`) melalui `@opennextjs/cloudflare` dengan domain produksi **`https://perisaiumi.web.id`** (`www.perisaiumi.web.id`):

1. **Buat bucket R2 untuk cache ISR** (sekali saja):
   ```bash
   npx wrangler r2 bucket create perisai-next-cache
   ```
2. **Daftarkan seluruh secrets produksi** ke Cloudflare Workers:
   ```bash
   npm run secrets:setup
   # atau satu per satu: npx wrangler secret put TURSO_DATABASE_URL
   ```
3. **Verifikasi infrastruktur sebelum deploy**:
   ```bash
   npm run typecheck && npm run lint && npm test
   ```
4. **Build & Deploy ke produksi**:
   ```bash
   npm run deploy
   ```

Panduan operasional lengkap (backup/restore Turso, rotasi secrets, monitoring `/api/health`, dan serah-terima kepengurusan) tersedia di [`docs/operations.md`](./docs/operations.md).

---

## 👥 Kontribusi & Pemeliharaan

1. **Aturan Utama**: Patuhi pedoman arsitektur pada [`docs/decisions.md`](./docs/decisions.md), [`docs/DATABASE_TURSO.md`](./docs/DATABASE_TURSO.md), dan referensi spesifikasi awal [`docs/perisai-umi-spec.json`](./docs/perisai-umi-spec.json).
2. Dilarang menjalankan migrasi destruktif (`prisma migrate reset` / `DROP TABLE`) karena database Turso dibagi bersama `PSDM-PORTAL` dan `KOMPRES_Portal`.
3. Pastikan `npm run typecheck`, `npm run lint`, dan `npm test` lolos sebelum melakukan commit dan push ke branch `main`.

---

<p align="center">
  <strong>UKM PERISAI UMI</strong> — Menumbuhkan Nalar, Membina Riset, Mengukir Prestasi.<br />
  Kampus II UMI Makassar, Sulawesi Selatan, Indonesia.
</p>
