import { sql, relations } from "drizzle-orm";
import {
  sqliteTable,
  integer,
  text,
  real,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/sqlite-core";

// ========================================================
// BAGIAN 1: TABEL MASTER DATA & REFERENSI AKADEMIK (M_*)
// ========================================================

export const mFakultas = sqliteTable("M_Fakultas", {
  idFakultas: integer("id_fakultas").primaryKey({ autoIncrement: true }),
  namaFakultas: text("nama_fakultas").notNull().unique(),
  kodeFakultas: text("kode_fakultas").unique(),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const mJurusan = sqliteTable("M_Jurusan", {
  idJurusan: integer("id_jurusan").primaryKey({ autoIncrement: true }),
  idFakultas: integer("id_fakultas")
    .notNull()
    .references(() => mFakultas.idFakultas, { onDelete: "cascade" }),
  namaJurusan: text("nama_jurusan").notNull(),
  jenjang: text("jenjang").notNull().default("S1"),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const mDepartemen = sqliteTable(
  "M_Departemen",
  {
    idDepartemen: integer("id_departemen").primaryKey({ autoIncrement: true }),
    namaDepartemen: text("nama_departemen").notNull().unique(),
    singkatan: text("singkatan").notNull().unique(),
    slug: text("slug").notNull().unique(),
    tupoksiUtama: text("tupoksi_utama"),
    deskripsiSingkat: text("deskripsi_singkat"),
    visi: text("visi"),
    misi: text("misi"),
    fotoGrup: text("foto_grup"),
    urutan: integer("urutan").notNull().default(0),
    isActive: integer("is_active").notNull().default(1),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [index("M_Departemen_is_active_urutan_idx").on(table.isActive, table.urutan)]
);

export const mJabatan = sqliteTable("M_Jabatan", {
  idJabatan: integer("id_jabatan").primaryKey({ autoIncrement: true }),
  idDepartemen: integer("id_departemen").references(
    () => mDepartemen.idDepartemen,
    { onDelete: "set null" }
  ),
  namaJabatan: text("nama_jabatan").notNull(),
  levelHirarki: integer("level_hirarki").notNull().default(5),
  urutan: integer("urutan").notNull().default(0),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const mPeriode = sqliteTable(
  "M_Periode",
  {
    idPeriode: integer("id_periode").primaryKey({ autoIncrement: true }),
    namaPeriode: text("nama_periode").notNull().unique(),
    tahunMulai: integer("tahun_mulai").notNull(),
    tahunSelesai: integer("tahun_selesai").notNull(),
    isActive: integer("is_active").notNull().default(0),
    temaKepengurusan: text("tema_kepengurusan"),
    visi: text("visi"),
    misi: text("misi"),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [index("M_Periode_is_active_idx").on(table.isActive)]
);

export const mRole = sqliteTable("M_Role", {
  idRole: integer("id_role").primaryKey({ autoIncrement: true }),
  namaRole: text("nama_role").notNull().unique(),
  label: text("label").notNull(),
  deskripsi: text("deskripsi"),
  permissions: text("permissions").default("[]"),
  modul: text("modul").notNull().default("cms"),
  isSystem: integer("is_system", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const mPembina = sqliteTable(
  "M_Pembina",
  {
    idPembina: integer("id_pembina").primaryKey({ autoIncrement: true }),
    nama: text("nama").notNull(),
    gelar: text("gelar"),
    jabatan: text("jabatan").notNull(),
    kategori: text("kategori").notNull().default("pembina"),
    fotoUrl: text("foto_url"),
    linkedin: text("linkedin"),
    urutan: integer("urutan").notNull().default(0),
    isActive: integer("is_active").notNull().default(1),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [index("M_Pembina_is_active_urutan_idx").on(table.isActive, table.urutan)]
);

// ========================================================
// BAGIAN 2: DATA KEANGGOTAAN & AKUN FUNGSIONARIS
// ========================================================

export const mAnggota = sqliteTable("M_Anggota", {
  idPerisai: text("id_perisai").primaryKey(),
  namaLengkap: text("nama_lengkap").notNull(),
  nim: text("nim").notNull().unique(),
  idJurusan: integer("id_jurusan").references(() => mJurusan.idJurusan, {
    onDelete: "set null",
  }),
  angkatan: integer("angkatan").notNull(),
  gen: integer("gen").notNull(),
  tempatLahir: text("tempat_lahir"),
  tanggalLahir: text("tanggal_lahir"),
  jenisKelamin: text("jenis_kelamin").default("L"),
  email: text("email").notNull().unique(),
  noWa: text("no_wa"),
  alamat: text("alamat"),
  linkedin: text("linkedin"),
  instagram: text("instagram"),
  hobi: text("hobi"),
  quotes: text("quotes"),
  fotoUrl: text("foto_url"),
  status: text("status").notNull().default("aktif"),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const mAkun = sqliteTable("M_Akun", {
  idAkun: integer("id_akun").primaryKey({ autoIncrement: true }),
  idPerisai: text("id_perisai")
    .notNull()
    .unique()
    .references(() => mAnggota.idPerisai, { onDelete: "cascade" }),
  idRole: integer("id_role")
    .notNull()
    .references(() => mRole.idRole, { onDelete: "restrict" }),
  passwordHash: text("password_hash").notNull(),
  isActive: integer("is_active").notNull().default(1),
  lastLogin: integer("last_login"),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const tAkunRole = sqliteTable(
  "T_Akun_Role",
  {
    idAkun: integer("id_akun")
      .notNull()
      .references(() => mAkun.idAkun, { onDelete: "cascade" }),
    idRole: integer("id_role")
      .notNull()
      .references(() => mRole.idRole, { onDelete: "cascade" }),
    ditetapkanOleh: text("ditetapkan_oleh").references(() => mAnggota.idPerisai, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    primaryKey({ columns: [table.idAkun, table.idRole] }),
    index("idx_t_akun_role_role").on(table.idRole),
  ]
);

export const tSesi = sqliteTable(
  "T_Sesi",
  {
    idSesi: text("id_sesi").primaryKey(),
    idAkun: integer("id_akun")
      .notNull()
      .references(() => mAkun.idAkun, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    payload: text("payload"),
    expiresAt: integer("expires_at").notNull(),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index("T_Sesi_id_akun_idx").on(table.idAkun),
    index("T_Sesi_expires_at_idx").on(table.expiresAt),
  ]
);

// ========================================================
// BAGIAN 3: TRANSAKSI KEPENGURUSAN & PROGRAM KERJA
// ========================================================

export const tKepengurusan = sqliteTable(
  "T_Kepengurusan",
  {
    idKepengurusan: integer("id_kepengurusan").primaryKey({
      autoIncrement: true,
    }),
    idPeriode: integer("id_periode")
      .notNull()
      .references(() => mPeriode.idPeriode, { onDelete: "cascade" }),
    idPerisai: text("id_perisai")
      .notNull()
      .references(() => mAnggota.idPerisai, { onDelete: "cascade" }),
    idJabatan: integer("id_jabatan")
      .notNull()
      .references(() => mJabatan.idJabatan, { onDelete: "restrict" }),
    idDepartemen: integer("id_departemen").references(
      () => mDepartemen.idDepartemen,
      { onDelete: "set null" }
    ),
    tier: text("tier").notNull().default("staf"),
    status: text("status").notNull().default("aktif"),
    urutan: integer("urutan").notNull().default(0),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    uniqueIndex("T_Kepengurusan_id_periode_id_perisai_id_jabatan_key").on(
      table.idPeriode,
      table.idPerisai,
      table.idJabatan
    ),
    index("T_Kepengurusan_id_periode_status_urutan_idx").on(
      table.idPeriode,
      table.status,
      table.urutan
    ),
    index("T_Kepengurusan_id_perisai_status_idx").on(
      table.idPerisai,
      table.status
    ),
    index("T_Kepengurusan_id_departemen_status_idx").on(
      table.idDepartemen,
      table.status
    ),
  ]
);

export const tProker = sqliteTable(
  "T_Proker",
  {
    idProker: integer("id_proker").primaryKey({ autoIncrement: true }),
    idDepartemen: integer("id_departemen")
      .notNull()
      .references(() => mDepartemen.idDepartemen, { onDelete: "cascade" }),
    idPeriode: integer("id_periode")
      .notNull()
      .references(() => mPeriode.idPeriode, { onDelete: "cascade" }),
    namaProker: text("nama_proker").notNull(),
    slug: text("slug").notNull().unique(),
    deskripsi: text("deskripsi"),
    targetPelaksanaan: text("target_pelaksanaan"),
    indikatorKeberhasilan: text("indikator_keberhasilan"),
    penanggungJawabId: text("penanggung_jawab_id").references(
      () => mAnggota.idPerisai,
      { onDelete: "set null" }
    ),
    fotoCover: text("foto_cover"),
    fotoDokumentasi: text("foto_dokumentasi"),
    status: text("status").notNull().default("rencana"),
    urutan: integer("urutan").notNull().default(0),
    diperbaruiOleh: text("diperbarui_oleh"),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index("T_Proker_status_urutan_idx").on(table.status, table.urutan),
    index("T_Proker_id_departemen_status_idx").on(
      table.idDepartemen,
      table.status
    ),
  ]
);

// ========================================================
// BAGIAN 4: KONTEN PUBLIK (BERITA, KOMPETISI, PRESTASI)
// ========================================================

export const tBerita = sqliteTable(
  "T_Berita",
  {
    idBerita: integer("id_berita").primaryKey({ autoIncrement: true }),
    idDepartemen: integer("id_departemen").references(
      () => mDepartemen.idDepartemen,
      { onDelete: "set null" }
    ),
    judul: text("judul").notNull(),
    slug: text("slug").notNull().unique(),
    kategori: text("kategori").notNull().default("berita"),
    ringkasan: text("ringkasan"),
    konten: text("konten").notNull(),
    fotoCover: text("foto_cover"),
    fotoDokumentasi: text("foto_dokumentasi"),
    penulisId: text("penulis_id").references(() => mAnggota.idPerisai, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("draft"),
    tanggalPublish: integer("tanggal_publish"),
    isFeatured: integer("is_featured").notNull().default(0),
    views: integer("views").notNull().default(0),
    diperbaruiOleh: text("diperbarui_oleh"),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index("T_Berita_status_is_featured_tanggal_publish_idx").on(
      table.status,
      table.isFeatured,
      table.tanggalPublish
    ),
    index("T_Berita_status_kategori_tanggal_publish_idx").on(
      table.status,
      table.kategori,
      table.tanggalPublish
    ),
    index("T_Berita_created_at_idx").on(table.createdAt),
  ]
);

export const tKompetisi = sqliteTable(
  "T_Kompetisi",
  {
    idKompetisi: integer("id_kompetisi").primaryKey({ autoIncrement: true }),
    idDepartemen: integer("id_departemen").references(
      () => mDepartemen.idDepartemen,
      { onDelete: "set null" }
    ),
    tipe: text("tipe").notNull().default("lomba"),
    namaKompetisi: text("nama_kompetisi").notNull(),
    slug: text("slug").notNull().unique(),
    kategori: text("kategori").notNull().default("KTI"),
    tingkat: text("tingkat").notNull().default("Nasional"),
    penyelenggara: text("penyelenggara").notNull(),
    deskripsi: text("deskripsi"),
    deadlinePendaftaran: integer("deadline_pendaftaran"),
    tanggalPelaksanaan: text("tanggal_pelaksanaan"),
    linkPendaftaran: text("link_pendaftaran"),
    linkPanduan: text("link_panduan"),
    linkPoster: text("link_poster"),
    status: text("status").notNull().default("published"),
    tanggalPublish: integer("tanggal_publish"),
    views: integer("views").notNull().default(0),
    penulisId: text("penulis_id"),
    diperbaruiOleh: text("diperbarui_oleh"),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index("T_Kompetisi_status_deadline_pendaftaran_idx").on(
      table.status,
      table.deadlinePendaftaran
    ),
    index("T_Kompetisi_status_tipe_idx").on(table.status, table.tipe),
  ]
);

export const tPrestasi = sqliteTable("T_Prestasi", {
  idPrestasi: integer("id_prestasi").primaryKey({ autoIncrement: true }),
  idPerisai: text("id_perisai")
    .notNull()
    .references(() => mAnggota.idPerisai, { onDelete: "cascade" }),
  namaKompetisi: text("nama_kompetisi").notNull(),
  judulKarya: text("judul_karya"),
  kategori: text("kategori"),
  tingkat: text("tingkat").notNull().default("Nasional"),
  peringkat: text("peringkat").notNull(),
  tahun: integer("tahun").notNull(),
  penyelenggara: text("penyelenggara"),
  fotoDokumentasi: text("foto_dokumentasi"),
  linkSertifikat: text("link_sertifikat"),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const tPrestasiAnggota = sqliteTable("T_Prestasi_Anggota", {
  idPrestasiAnggota: integer("id_prestasi_anggota").primaryKey({
    autoIncrement: true,
  }),
  idPrestasi: integer("id_prestasi")
    .notNull()
    .references(() => tPrestasi.idPrestasi, { onDelete: "cascade" }),
  idPerisai: text("id_perisai").references(() => mAnggota.idPerisai, {
    onDelete: "set null",
  }),
  namaAnggota: text("nama_anggota").notNull(),
  peran: text("peran").notNull().default("Anggota"),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

// ========================================================
// BAGIAN 5: KEUANGAN, PESAN, PENGATURAN, AUDIT & MEDIA
// ========================================================

export const tKeuangan = sqliteTable("T_Keuangan", {
  idTransaksi: integer("id_transaksi").primaryKey({ autoIncrement: true }),
  idPeriode: integer("id_periode")
    .notNull()
    .references(() => mPeriode.idPeriode, { onDelete: "cascade" }),
  jenisTransaksi: text("jenis_transaksi").notNull(),
  kategori: text("kategori").notNull().default("Kas Bulanan"),
  nominal: real("nominal").notNull().default(0),
  keterangan: text("keterangan").notNull(),
  tanggalTransaksi: text("tanggal_transaksi").notNull(),
  buktiNota: text("bukti_nota"),
  dicatatOleh: text("dicatat_oleh").references(() => mAnggota.idPerisai, {
    onDelete: "set null",
  }),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const tPesanMasuk = sqliteTable(
  "T_Pesan_Masuk",
  {
    idPesan: integer("id_pesan").primaryKey({ autoIncrement: true }),
    namaPengirim: text("nama_pengirim").notNull(),
    email: text("email").notNull(),
    noWa: text("no_wa"),
    instansi: text("instansi"),
    tujuan: text("tujuan").notNull().default("pertanyaan"),
    subjek: text("subjek").notNull(),
    isiPesan: text("isi_pesan").notNull(),
    isRead: integer("is_read").notNull().default(0),
    dibalasPada: integer("dibalas_pada"),
    dibalasOleh: text("dibalas_oleh"),
    ipAddress: text("ip_address"),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index("T_Pesan_Masuk_is_read_created_at_idx").on(
      table.isRead,
      table.createdAt
    ),
    index("T_Pesan_Masuk_created_at_idx").on(table.createdAt),
  ]
);

export const tPengaturan = sqliteTable("T_Pengaturan", {
  kunci: text("kunci").primaryKey(),
  nilai: text("nilai"),
  tipe: text("tipe").notNull().default("string"),
  diperbaruiOleh: text("diperbarui_oleh"),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const tAuditLog = sqliteTable(
  "T_Audit_Log",
  {
    idLog: integer("id_log").primaryKey({ autoIncrement: true }),
    idAkun: integer("id_akun"),
    aksi: text("aksi").notNull(),
    entitas: text("entitas").notNull(),
    idEntitas: text("id_entitas"),
    dataLama: text("data_lama"),
    dataBaru: text("data_baru"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index("T_Audit_Log_created_at_idx").on(table.createdAt),
    index("T_Audit_Log_id_akun_created_at_idx").on(
      table.idAkun,
      table.createdAt
    ),
  ]
);

export const tMedia = sqliteTable("T_Media", {
  idMedia: text("id_media").primaryKey(),
  namaBerkas: text("nama_berkas").notNull(),
  kunciPenyimpanan: text("kunci_penyimpanan").notNull().unique(),
  url: text("url").notNull(),
  tipeMime: text("tipe_mime").notNull(),
  ukuranByte: integer("ukuran_byte").notNull(),
  lebar: integer("lebar"),
  tinggi: integer("tinggi"),
  altText: text("alt_text"),
  diunggahOleh: text("diunggah_oleh"),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

// ========================================================
// RELATIONS
// ========================================================

export const mFakultasRelations = relations(mFakultas, ({ many }) => ({
  jurusan: many(mJurusan),
}));

export const mJurusanRelations = relations(mJurusan, ({ one, many }) => ({
  fakultas: one(mFakultas, {
    fields: [mJurusan.idFakultas],
    references: [mFakultas.idFakultas],
  }),
  anggota: many(mAnggota),
}));

export const mDepartemenRelations = relations(mDepartemen, ({ many }) => ({
  jabatan: many(mJabatan),
  kepengurusan: many(tKepengurusan),
  proker: many(tProker),
  berita: many(tBerita),
  kompetisi: many(tKompetisi),
}));

export const mJabatanRelations = relations(mJabatan, ({ one, many }) => ({
  departemen: one(mDepartemen, {
    fields: [mJabatan.idDepartemen],
    references: [mDepartemen.idDepartemen],
  }),
  kepengurusan: many(tKepengurusan),
}));

export const mPeriodeRelations = relations(mPeriode, ({ many }) => ({
  kepengurusan: many(tKepengurusan),
  proker: many(tProker),
  keuangan: many(tKeuangan),
}));

export const mRoleRelations = relations(mRole, ({ many }) => ({
  akun: many(mAkun),
  akunRoles: many(tAkunRole),
}));

export const mAnggotaRelations = relations(mAnggota, ({ one, many }) => ({
  jurusan: one(mJurusan, {
    fields: [mAnggota.idJurusan],
    references: [mJurusan.idJurusan],
  }),
  akun: one(mAkun, {
    fields: [mAnggota.idPerisai],
    references: [mAkun.idPerisai],
  }),
  kepengurusan: many(tKepengurusan),
  prestasi: many(tPrestasi),
  prestasiTim: many(tPrestasiAnggota),
  prokerPj: many(tProker),
  beritaDitulis: many(tBerita),
  keuanganDicatat: many(tKeuangan),
}));

export const mAkunRelations = relations(mAkun, ({ one, many }) => ({
  anggota: one(mAnggota, {
    fields: [mAkun.idPerisai],
    references: [mAnggota.idPerisai],
  }),
  role: one(mRole, {
    fields: [mAkun.idRole],
    references: [mRole.idRole],
  }),
  akunRoles: many(tAkunRole),
  sesi: many(tSesi),
}));

export const tAkunRoleRelations = relations(tAkunRole, ({ one }) => ({
  akun: one(mAkun, {
    fields: [tAkunRole.idAkun],
    references: [mAkun.idAkun],
  }),
  role: one(mRole, {
    fields: [tAkunRole.idRole],
    references: [mRole.idRole],
  }),
}));

export const tSesiRelations = relations(tSesi, ({ one }) => ({
  akun: one(mAkun, {
    fields: [tSesi.idAkun],
    references: [mAkun.idAkun],
  }),
}));

export const tKepengurusanRelations = relations(tKepengurusan, ({ one }) => ({
  periode: one(mPeriode, {
    fields: [tKepengurusan.idPeriode],
    references: [mPeriode.idPeriode],
  }),
  anggota: one(mAnggota, {
    fields: [tKepengurusan.idPerisai],
    references: [mAnggota.idPerisai],
  }),
  jabatan: one(mJabatan, {
    fields: [tKepengurusan.idJabatan],
    references: [mJabatan.idJabatan],
  }),
  departemen: one(mDepartemen, {
    fields: [tKepengurusan.idDepartemen],
    references: [mDepartemen.idDepartemen],
  }),
}));

export const tProkerRelations = relations(tProker, ({ one }) => ({
  departemen: one(mDepartemen, {
    fields: [tProker.idDepartemen],
    references: [mDepartemen.idDepartemen],
  }),
  periode: one(mPeriode, {
    fields: [tProker.idPeriode],
    references: [mPeriode.idPeriode],
  }),
  penanggungJawab: one(mAnggota, {
    fields: [tProker.penanggungJawabId],
    references: [mAnggota.idPerisai],
  }),
}));

export const tBeritaRelations = relations(tBerita, ({ one }) => ({
  departemen: one(mDepartemen, {
    fields: [tBerita.idDepartemen],
    references: [mDepartemen.idDepartemen],
  }),
  penulis: one(mAnggota, {
    fields: [tBerita.penulisId],
    references: [mAnggota.idPerisai],
  }),
}));

export const tKompetisiRelations = relations(tKompetisi, ({ one }) => ({
  departemen: one(mDepartemen, {
    fields: [tKompetisi.idDepartemen],
    references: [mDepartemen.idDepartemen],
  }),
}));

export const tPrestasiRelations = relations(tPrestasi, ({ one, many }) => ({
  anggota: one(mAnggota, {
    fields: [tPrestasi.idPerisai],
    references: [mAnggota.idPerisai],
  }),
  tim: many(tPrestasiAnggota),
}));

export const tPrestasiAnggotaRelations = relations(
  tPrestasiAnggota,
  ({ one }) => ({
    prestasi: one(tPrestasi, {
      fields: [tPrestasiAnggota.idPrestasi],
      references: [tPrestasi.idPrestasi],
    }),
    anggota: one(mAnggota, {
      fields: [tPrestasiAnggota.idPerisai],
      references: [mAnggota.idPerisai],
    }),
  })
);

export const tKeuanganRelations = relations(tKeuangan, ({ one }) => ({
  periode: one(mPeriode, {
    fields: [tKeuangan.idPeriode],
    references: [mPeriode.idPeriode],
  }),
  dicatatOlehUser: one(mAnggota, {
    fields: [tKeuangan.dicatatOleh],
    references: [mAnggota.idPerisai],
  }),
}));
