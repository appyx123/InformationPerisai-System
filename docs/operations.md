# Panduan Operasional Sistem — UKM PERISAI UMI

Dokumen ini berisi Standard Operating Procedure (SOP) untuk deployment produksi (**Cloudflare Workers via OpenNext**), pencadangan (**Turso Cloud LibSQL** & **Cloudflare R2**), pemulihan data (restore), pemantauan kesehatan sistem, serta serah-terima antar-kepengurusan UKM PERISAI UMI.

---

## 1. Deployment Produksi & Manajemen Secrets (Cloudflare Workers)

Aplikasi produksi berjalan pada **Cloudflare Workers** (`perisai-info-web`, konfigurasi di [`wrangler.jsonc`](../wrangler.jsonc) dan [`open-next.config.ts`](../open-next.config.ts)) dengan domain kustom **`https://perisaiumi.web.id`** (`www.perisaiumi.web.id`).

### Prasyarat Sekali Jalan
1. Pastikan bucket R2 untuk cache ISR Next.js sudah tersedia:
   ```bash
   npx wrangler r2 bucket create perisai-next-cache
   ```
2. Daftarkan seluruh secrets produksi (jangan pernah menulis secret di `wrangler.jsonc` atau Git):
   ```bash
   # Mode otomatis dari .env / .dev.vars atau interaktif
   npm run secrets:setup
   # Verifikasi daftar secret yang sudah terdaftar
   npx wrangler secret list
   ```

### Prosedur Deploy Pembaruan
```bash
# 1. Validasi kode sebelum deploy
npm run typecheck && npm run lint && npm test

# 2. Build worker & deploy ke Cloudflare Workers (NEXT_PUBLIC_APP_URL=https://perisaiumi.web.id)
npm run deploy
```

> **Catatan Cache ISR**: Setiap perubahan konten di Panel Admin otomatis memicu `revalidatePublicPaths()` (`WORKER_SELF_REFERENCE` + header `x-prerender-revalidate`) untuk memperbarui cache R2 secara instan tanpa menunggu batas 300 detik.

---

## 2. Cadangan Data (Backup)

### Basis Data Produksi (Turso Cloud LibSQL)
Backup rutin dilakukan melalui **Turso CLI** (dump SQL lengkap) atau memanfaatkan fitur *Point-in-Time Recovery* Turso:
```bash
# Ekspor dump SQL lengkap dari Turso Cloud
turso db shell <nama-database> .dump > backup-turso-$(date +%Y%m%d).sql
```
Simpan berkas dump terkompresi di penyimpanan internal organisasi yang aman (bukan di repositori Git).

### Basis Data Lokal (Development Offline)
Salin berkas `psdm-db.db` ke direktori backup lokal sebelum melakukan eksperimen skema.

### Media dan Berkas Unggahan
- **Cloudflare R2 (Produksi)**: Berkas media disimpan di bucket R2 yang dikonfigurasi pada `R2_BUCKET` dan disajikan melalui proxy same-origin `/api/media/file/[...key]`. Lakukan sinkronisasi berkala jika diperlukan cadangan lintas-penyedia.
- **Lokal (`STORAGE_DRIVER=local`)**: Cadangkan folder `public/uploads/`.

---

## 3. Pemulihan Data (Restore)

### Memulihkan Basis Data Turso Cloud
1. Buat database baru dari berkas dump cadangan menggunakan Turso CLI:
   ```bash
   turso db create <nama-db-baru> --from-dump backup-turso-YYYYMMDD.sql
   ```
2. Buat token autentikasi baru untuk database hasil pemulihan:
   ```bash
   turso db tokens create <nama-db-baru>
   ```
3. Perbarui secrets Cloudflare Workers (`TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN`):
   ```bash
   npx wrangler secret put TURSO_DATABASE_URL
   npx wrangler secret put TURSO_AUTH_TOKEN
   ```
4. Verifikasi konektivitas dengan `npm run check:infra` dan `GET https://perisaiumi.web.id/api/health`.

### Memulihkan Basis Data SQLite Lokal
1. Hentikan server development (`npm run dev`).
2. Pulihkan berkas `psdm-db.db` dari cadangan.
3. Verifikasi integritas skema sebelum menjalankan aplikasi kembali.

> **Catatan Legasi PostgreSQL**: Sistem saat ini murni menggunakan Turso Cloud LibSQL (produksi) dan SQLite 3 (lokal). Riwayat migrasi PostgreSQL lama diarsipkan pada [`docs/archive/POSTGRESQL_MIGRATION_HISTORY.md`](./archive/POSTGRESQL_MIGRATION_HISTORY.md).

---

## 4. SOP Serah-Terima Antar-Periode Kepengurusan

Setiap pergantian periode kepengurusan UKM PERISAI UMI, tim IT/Media wajib melakukan langkah-langkah berikut:

### Langkah 1: Buat & Aktifkan Periode Baru
1. Masuk ke panel admin (`/admin/periods`).
2. Klik tombol **Tambah Periode Baru**.
3. Masukkan nama periode (contoh: `2027/2028`), visi, misi, dan tanggal mulai.
4. Aktifkan opsi **Jadikan Sebagai Periode Aktif** (sistem otomatis menonaktifkan status aktif pada periode sebelumnya).

### Langkah 2: Manajemen Akun & Peran Pengurus Baru
1. `SUPER_ADMIN` membuat atau mengaktifkan akun untuk Pengurus Inti dan Kepala Departemen baru di menu `/admin/users`.
2. Sesuaikan matriks izin granular (33 kunci izin) apabila ada peran kustom di menu `/admin/roles`.
3. Ubah peran pengurus demisioner atau nonaktifkan status akun (`is_active = 0`) jika masa bakti telah berakhir.
4. Lakukan rotasi kata sandi akun `SUPER_ADMIN` dan simpan di brankas kata sandi organisasi (mis. Bitwarden/KeePass).

### Langkah 3: Pembaruan Struktur Organisasi & Pengaturan Situs
1. Input data pengurus baru pada menu `/admin/members` di bawah periode aktif, lalu unggah foto resmi terbaru.
2. Perbarui label periode aktif, jumlah pengurus/alumni, dan konfigurasi profil di `/admin/settings`.

---

## 5. Monitoring & Pemeriksaan Kesehatan

- **Health Check HTTP**: `GET /api/health` (di-cache 30 detik per isolate Cloudflare Workers) memeriksa status koneksi Turso/SQLite, status CDN & konfigurasi R2, serta status konfigurasi Turnstile. Cocok untuk uptime monitor eksternal (UptimeKuma / BetterUptime).
- **Diagnostik CLI**:
  - `npm run test:connections` — Uji koneksi cepat Turso & R2.
  - `npm run check:infra` — Diagnostik 4 komponen (Turso, R2 CDN, R2 S3 API, Turnstile).
- **Observability Cloudflare Workers**: Log produksi aktif di `wrangler.jsonc` (`head_sampling_rate: 0.1`, persist enabled) dan dapat dipantau melalui Dashboard Cloudflare Workers & Pages.

---

## 6. Koordinasi Database Bersama (PSDM & KOMPRES)

Database **Turso Cloud LibSQL** dibagi bersama tiga repositori UKM PERISAI UMI:
- `InformationPerisai-System` (`perisaiumi.web.id`) — 21 tabel (`M_*` & `T_*`)
- `PSDM-PORTAL` (`psdmperisai.online`) — berbagi 12 tabel inti `M_*`/`T_*` + mengelola 13 tabel eksklusif PSDM (`T_Kegiatan`, `T_Absensi`, `T_Izin_Kegiatan`, `T_Sesi_PDH`, `T_WA_Broadcast`, dll.)
- `KOMPRES_Portal` — portal kompetisi & prestasi

### Aturan Koordinasi
1. **Dilarang menjalankan migrasi destruktif** (`DROP TABLE`, `DROP COLUMN`, `prisma migrate reset`). Setiap perubahan skema wajib aditif dan dikoordinasikan antar-tim repo.
2. **Kompatibilitas Autentikasi**: Akun pada `M_Akun` menggunakan format hash **PBKDF2-HMAC-SHA256 97-karakter** yang kompatibel penuh antara CMS Website dan `PSDM-PORTAL`.
3. **Aktivasi Akun Fungsionaris Baru**:
   - Berikan ID PERISAI (PRN) kepada masing-masing pengurus.
   - Distribusikan `<kata-sandi-awal>` melalui saluran internal yang aman dan instruksikan penggantian kata sandi pada login pertama.
4. **Penyerahan Snapshot Offline (Jika Diperlukan)**: Sertakan berkas `db/migrations/002_complete_perisai_schema.sql`, `db/README.md`, dan [`docs/DATABASE_TURSO.md`](./DATABASE_TURSO.md).

