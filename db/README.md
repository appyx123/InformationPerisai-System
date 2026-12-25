# Dokumentasi Basis Data Terpadu — UKM PERISAI UMI

Direktori ini memuat skrip DDL, migrasi aditif, dan pengamanan basis data organisasi UKM PERISAI UMI. Sistem ini menggunakan **Turso Cloud LibSQL** di produksi (berbagi satu database bersama `PSDM-PORTAL` dan `KOMPRES_Portal`) serta **SQLite Lokal (`psdm-db.db`)** untuk development offline.

> Untuk kamus data kolom-per-kolom lengkap, diagram ERD, daftar indeks komposit, dan panduan Turso CLI, lihat [`docs/DATABASE_TURSO.md`](../docs/DATABASE_TURSO.md).

---

## 🏛️ Arsitektur Skema Master & Transaksi Terpadu (21 Tabel Fisik)

Sesuai **ADR 008** dan **ADR 009**, skema database aktif terdiri dari **21 tabel fisik bersih** (9 Tabel Master `M_*` dan 12 Tabel Transaksi `T_*`) yang didefinisikan pada [`prisma/schema.prisma`](../prisma/schema.prisma) dan [`db/migrations/002_complete_perisai_schema.sql`](./migrations/002_complete_perisai_schema.sql):

### 1. Tabel Master (`M_*` — 9 Tabel)
| Nama Tabel | Deskripsi | Keterangan Kunci |
| :--- | :--- | :--- |
| `M_Fakultas` | Referensi fakultas di Universitas Muslim Indonesia | `id_fakultas` (PK), `nama_fakultas`, `kode_fakultas` |
| `M_Jurusan` | Program studi/jurusan per fakultas | `id_jurusan` (PK), `id_fakultas` (FK), `nama_jurusan`, `jenjang` |
| `M_Departemen` | Divisi/departemen & badan fungsionaris | `id_departemen` (PK), `nama_departemen`, `singkatan`, `slug`, `tupoksi_utama`, `visi`, `misi`, `foto_grup` |
| `M_Jabatan` | Struktur jabatan fungsionaris | `id_jabatan` (PK), `id_departemen` (FK), `nama_jabatan`, `level_hirarki`, `urutan` |
| `M_Periode` | Periode masa bakti kepengurusan | `id_periode` (PK), `nama_periode`, `tahun_mulai`, `tahun_selesai`, `is_active` |
| `M_Role` | Hak akses otorisasi sistem (Dynamic RBAC) | `id_role` (PK), `nama_role` (`SUPER_ADMIN`, `ADMIN`, `EDITOR`, dst.), `label`, `permissions` (JSON array), `is_system` |
| `M_Pembina` | Data Dewan Pembina, Penasihat & Alumni Kehormatan | `id_pembina` (PK), `nama`, `gelar`, `jabatan`, `kategori`, `foto_url`, `is_active` |
| `M_Anggota` | Profil lengkap anggota dan pengurus | `id_perisai` (PK - contoh: `PRN0238`), `nama_lengkap`, `nim`, `id_jurusan` (FK), `email`, `no_wa`, `angkatan`, `gen`, `status` |
| `M_Akun` | Kredensial autentikasi login fungsionaris | `id_akun` (PK), `id_perisai` (FK/Unique), `id_role` (FK), `password_hash` (PBKDF2-SHA256 97-karakter), `is_active`, `last_login` |

### 2. Tabel Transaksi & Konten (`T_*` — 12 Tabel)
| Nama Tabel | Deskripsi | Keterangan Kunci |
| :--- | :--- | :--- |
| `T_Sesi` | Penyimpanan sesi aktif opaque token (`perisai_session_id`) | `id_sesi` (PK), `id_akun` (FK), `token` (Unique), `expires_at` |
| `T_Kepengurusan` | Pemetaan penugasan anggota di periode aktif | `id_kepengurusan` (PK), `id_periode` (FK), `id_perisai` (FK), `id_jabatan` (FK), `id_departemen` (FK), `tier` (`inti`, `kadep`, `staf`) |
| `T_Proker` | Program kerja tahunan tiap departemen | `id_proker` (PK), `id_departemen` (FK), `id_periode` (FK), `nama_proker`, `slug`, `foto_cover`, `foto_dokumentasi`, `status` |
| `T_Berita` | Publikasi berita, riset, opini, dan pengumuman | `id_berita` (PK), `id_departemen` (FK), `penulis_id` (FK), `judul`, `slug`, `konten`, `foto_cover`, `foto_dokumentasi`, `status` |
| `T_Kompetisi` | Direktori peluang lomba, beasiswa, seminar, dan hibah | `id_kompetisi` (PK), `id_departemen` (FK), `nama_kompetisi`, `slug`, `kategori`, `tingkat`, `tipe`, `deadline_pendaftaran` |
| `T_Prestasi` | Portofolio rekam jejak juara & medali | `id_prestasi` (PK), `id_perisai` (FK), `nama_kompetisi`, `judul_karya`, `peringkat`, `tahun` |
| `T_Prestasi_Anggota` | Detail anggota tim prestasi (Normalisasi 1NF & 2NF) | `id_prestasi_anggota` (PK), `id_prestasi` (FK), `id_perisai` (FK/Null), `nama_anggota`, `peran` |
| `T_Keuangan` | Pembukuan kas masuk & kas keluar (di-decouple ke app kas mandiri) | `id_transaksi` (PK), `id_periode` (FK), `jenis_transaksi`, `kategori`, `nominal`, `tanggal_transaksi`, `dicatat_oleh` (FK) |
| `T_Pesan_Masuk` | Kotak masuk formulir kontak publik | `id_pesan` (PK), `nama_pengirim`, `email`, `no_wa`, `subjek`, `isi_pesan`, `is_read` |
| `T_Pengaturan` | Pengaturan konfigurasi global situs (*key-value*) | `kunci` (PK), `nilai`, `tipe`, `diperbarui_oleh` |
| `T_Audit_Log` | Jejak rekam aktivitas dan perubahan data | `id_log` (PK), `id_akun` (FK), `aksi`, `entitas`, `id_entitas`, `ip_address` |
| `T_Media` | Indeks berkas media di Cloudflare R2 / disk lokal | `id_media` (PK), `nama_berkas`, `kunci_penyimpanan`, `url`, `tipe_mime`, `ukuran_byte` |

### 3. Normalisasi & Konsolidasi ADR 009
- **1NF – 3NF**: Atribut relasional terpisah rapi (fakultas diturunkan via `M_Jurusan` → `M_Fakultas`, kredensial login dipisah di `M_Akun`, anggota tim prestasi dipisah di `T_Prestasi_Anggota`).
- **Konsolidasi Tabel (ADR 009)**: Tabel lama `T_Proker_Dokumentasi`, `T_Berita_Foto`, `T_Galeri`, `T_Statistik`, serta seluruh SQL Views telah dihapus. Multi-foto digabung ke kolom `foto_dokumentasi`, aset media terpusat di `T_Media`, dan statistik beranda dihitung dinamis atau dikonfigurasi lewat `T_Pengaturan`.
- **Database Bersama Ekosistem PERISAI**: Database Turso juga menampung **13 tabel eksklusif `PSDM-PORTAL`** (`M_Kategori_Kegiatan`, `T_Kegiatan`, `T_Absensi`, `T_Izin_Kegiatan`, `T_PJ_Departemen`, `T_Akun_Role`, `T_WA_Broadcast`, `T_WA_Broadcast_Penerima`, `T_WA_Pengingat`, `T_WA_Pengingat_Penerima`, `M_Konfigurasi_PDH`, `T_Sesi_PDH`, `T_Catatan_PDH`). CMS publik dilarang mengubah atau menghapus tabel-tabel tersebut.

---

## 🔑 Kredensial Login Fungsionaris (PRN Based)

Sistem menggunakan nomor registrasi **PRN (ID PERISAI)** atau email terdaftar di `M_Anggota` sebagai identitas login utama pengurus:
- **Identitas Login**: Format ID PERISAI (misalnya: `PRN0238` atau `PRN 0238`, otomatis dinormalisasi) atau alamat email di `M_Anggota`.
- **Algoritma Hash**: Format standar PSDM **97-karakter PBKDF2-HMAC-SHA256** (`<32-hex salt>:<64-hex key>`, `100.000` iterasi via Web Crypto API). Akun seed legacy berformat SHA-256 otomatis di-rehash ke format PBKDF2 saat login berhasil.
- **Pengurus Wajib**: Mengganti kata sandi awal (`<kata-sandi-awal>` yang diberikan secara internal) setelah login pertama kali.

---

## 👥 Data Kepengurusan Riil Periode 2026–2027

Basis data telah terisi dengan **42 fungsionaris resmi** UKM PERISAI UMI Generasi 11:
1. **Pengurus Inti (Pimpinan Utama, Sekretariat & Keuangan)**:
   - Ketua Umum: **Aisyah Ramadhani Muchlis** (`PRN 0238`)
   - Sekretaris Umum: **Baiq Indar Pirayati** (`PRN 0241`)
   - Bendahara Umum: **Muhammad Aidhil Aksan** (`PRN 0250`)
2. **Departemen Riset dan Teknologi**: Muhammad Rifky Saputra Scania (Kadep), Nayla Ananda, Ni'matun Nayiroh, Rizqi Ananda Jalil, A. Nurul Fauziah Az-zahra, Muhammad Adrian, Leon Octa Pratama.
3. **Departemen PSDM**: Muhammad Rafli (Kadep), Surya Putra Jie, Wa Ode Aqilah, Asmalinda Azis.
4. **Departemen Humas**: Risha Dwi Pangestu (Kadep), Achmad Ersyad, La Ode Ahmad Dinajad, Muh Zulkifli Hasril, Aswar Kurniawan, La Ode Muh. Dhefan Kasyfillah, Siti Nur Azizah.
5. **Departemen Media & Informasi**: Nahwa Kaka Saputra Anggareksa (Kadep), Mutia Salianti, Anaway Maryam Tenrisompa, Andi Muhammad Syahrizan, Muh. Fauzan Al Anshari, Putri Ananda Sagita, Nabila Putri Lestari.
6. **Departemen Penalaran dan Keilmuan**: Nur Eka Saputri (Kadep), Anisha Az-Zahrah, Afifa Turrofiah, Elsa Salsabila, Nurfauziah, Muh. Ishak Syam.
7. **Departemen Kompetisi dan Prestasi**: Andi Yusliana (Kadep), A. Aisya Sulistina, Faradilla Ramadania Iski Thalib, Nuratika, Muhammad Aidil, Ainun Nurul Safitri, Fadil Angga Saputra, Hilal S. Ahmad.

---

## 📦 Panduan Pengiriman Basis Data ke PSDM

Untuk menyerahkan database ini kepada tim **PSDM (Pengembangan Sumber Daya Manusia)**:

### 1. Menggunakan File Database SQLite Mandiri
Berkas basis data lengkap telah berada di direktori utama:
- Jalur file: `psdm-db.db`
- Berkas ini siap disalin, dibuka menggunakan kakas SQLite GUI (seperti *DB Browser for SQLite*, *DBeaver*, atau *TablePlus*), atau dipindahkan langsung ke sistem internal PSDM.

### 2. Menggunakan Berkas Migrasi DDL Mentah
Berkas DDL SQL murni tersedia di:
- [`db/migrations/002_complete_perisai_schema.sql`](./migrations/002_complete_perisai_schema.sql)
- Skrip ini dirancang khusus untuk SQLite 3.35+ (lingkungan lokal) dan Turso Cloud LibSQL (lingkungan produksi Cloudflare Edge).

---

## ⚡ Skrip Operasional Database

```bash
# Generate Prisma Client (21 model)
npx prisma generate

# Uji koneksi Turso Cloud LibSQL & Cloudflare R2
npm run test:connections

# Diagnostik lengkap infrastruktur (Turso, R2 CDN, R2 S3 API, Turnstile)
npm run check:infra

# Verifikasi konsistensi tabel antara SQLite lokal & Turso Cloud
node scripts/verify-all-db.mjs

# Pengecekan keamanan file migrasi SQL
node db/guard.mjs sql db/migrations/<nama_file>.sql

# Pengecekan snapshot skema live SQLite lokal
node db/guard.mjs live psdm-db.db
```

> **Catatan**:
> - Skrip seeding/reset lokal (`prisma/seed*.ts`, `scripts/*seed*`, `scripts/*-turso.mjs`, `scripts/reset-and-remigrate-all.mjs`) sengaja diabaikan oleh `.gitignore` agar data kredensial/seed tidak ter-push ke Git.
> - **Peringatan**: Jangan jalankan `db/migrate-turso.mjs` secara langsung pada database Turso baru karena bagian seeding-nya masih merujuk tabel `web_*` lama. Gunakan `turso db shell <nama-db> < db/migrations/002_complete_perisai_schema.sql` dan indeks komposit di [`docs/DATABASE_TURSO.md`](../docs/DATABASE_TURSO.md).
