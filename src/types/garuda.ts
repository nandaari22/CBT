export type RoleName = 'admin' | 'guru' | 'siswa';

export interface UserAccount {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  company: string;
  phone: string;
  active: number;
  created_on: number;
  last_login: number | null;
}

export interface Group {
  id: number;
  name: RoleName;
  description: string;
}

export interface UserGroup {
  id: number;
  user_id: number;
  group_id: number;
}

export interface UserProfile {
  id_user: number;
  nama_lengkap: string;
  jabatan: string;
  level_access: number;
  foto: string;
}

export interface SchoolSetting {
  id_setting: number;
  kode_sekolah: string;
  sekolah: string;
  npsn: string;
  nss: string;
  jenjang: number; // 1=SD/MI, 2=SMP/MTs, 3=SMA/MA/SMK
  kepsek: string;
  nip: string;
  tanda_tangan: string;
  alamat: string;
  desa: string;
  kecamatan: string;
  kota: string;
  provinsi: string;
  kode_pos: number;
  telp: string;
  fax: string;
  web: string;
  email: string;
  nama_aplikasi: string;
  logo_kanan: string;
  logo_kiri: string;
  versi: string;
  ip_server: string;
  waktu: string;
  server: string;
  id_server: string;
  sekolah_id: string;
  db_versi: string;
  satuan_pendidikan: string;
  cbt_only?: number;
}

export interface ApiSetting {
  id: number;
  auto_sync: number;
  edit_profile_siswa: number;
  edit_profile_guru: number;
}

export interface ApiToken {
  id_api: number;
  timestamp: string;
  id_user: number;
  address: string;
  agent: string;
  device: string;
  token: string;
}

export interface Bulan {
  id_bln: number;
  nama_bln: string;
}

export interface Hari {
  id_hri: number;
  nama_hri: string;
}

export interface MasterTp {
  id_tp: number;
  tahun: string;
  active: number;
}

export interface MasterSmt {
  id_smt: number;
  smt: string;
  nama_smt: string;
  active: number;
}

export interface LevelKelas {
  id_level: number;
  level: string;
}

export interface LevelGuru {
  id_level: number;
  level: string;
}

export interface MasterJurusan {
  id_jurusan: number;
  nama_jurusan: string;
  kode_jurusan: string;
  mapel_peminatan: string | null;
  status: number;
  deletable: number;
}

export interface MasterKelompokMapel {
  id_kel_mapel: number;
  kode_kel_mapel: string;
  nama_kel_mapel: string;
  kategori: string;
  id_parent: number;
}

export interface MasterMapel {
  id_mapel: number;
  nama_mapel: string;
  kode: string;
  kelompok: string;
  bobot_p: number;
  bobot_k: number;
  jenjang: number;
  urutan: number;
  status: number;
  deletable: number;
  urutan_tampil: number;
}

export interface MasterEkstra {
  id_ekstra: number;
  nama_ekstra: string;
  kode_ekstra: string;
}

export interface MasterGuru {
  id_guru: number;
  id_user: number | null;
  nip: string;
  nama_guru: string;
  email: string;
  kode_guru: string;
  username: string;
  password: string;
  no_ktp: string;
  tempat_lahir: string;
  tgl_lahir: string;
  jenis_kelamin: string;
  agama: string;
  no_hp: string;
  alamat_jalan: string;
  rt_rw: string;
  dusun: string;
  kelurahan: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  kode_pos: number | null;
  kewarganegaraan: string;
  nuptk: string;
  jenis_ptk: string;
  tgs_tambahan: string;
  status_pegawai: string;
  status_aktif: string;
  status_nikah: string;
  tmt: string;
  keahlian_isyarat: string;
  npwp: string;
  foto: string;
}

export interface JabatanGuru {
  id_jabatan_guru: string;
  id_guru: number;
  id_jabatan: number; // 1=Kepsek, 2=Wakasek, 3=BK, 4=Walikelas, 5=Guru
  id_kelas: number;
  mapel_kelas: Array<{ id_mapel: number; nama_mapel?: string; kelas_id: number[] }>;
  ekstra_kelas: Array<{ id_ekstra: number; kelas_id: number[] }>;
  id_tp: number;
  id_smt: number;
}

export interface MasterKelas {
  id_kelas: number;
  id_tp: number;
  id_smt: number;
  nama_kelas: string;
  kode_kelas: string;
  jurusan_id: number;
  level_id: number;
  guru_id: number;
  siswa_id: number | null;
  jumlah_siswa: number[];
  set_siswa: string;
}

export interface MasterSiswa {
  id_siswa: number;
  nisn: string;
  nis: string;
  nama: string;
  jenis_kelamin: 'L' | 'P';
  username: string;
  password: string;
  kelas_awal: number;
  tahun_masuk: string;
  sekolah_asal: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  agama: string;
  hp: string;
  email: string;
  foto: string;
  anak_ke: number | null;
  status_keluarga: string;
  alamat: string;
  rt: string;
  rw: string;
  kelurahan: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  kode_pos: number | null;
  nama_ayah: string;
  tgl_lahir_ayah: string;
  pendidikan_ayah: string;
  pekerjaan_ayah: string;
  nohp_ayah: string;
  alamat_ayah: string;
  nama_ibu: string;
  tgl_lahir_ibu: string;
  pendidikan_ibu: string;
  pekerjaan_ibu: string;
  nohp_ibu: string;
  alamat_ibu: string;
  nama_wali: string;
  tgl_lahir_wali: string;
  pendidikan_wali: string;
  pekerjaan_wali: string;
  nohp_wali: string;
  alamat_wali: string;
  nik: string;
  warga_negara: string;
  uid: string;
  active?: number;
}

export interface KelasSiswa {
  id_kelas_siswa: number;
  id_tp: number;
  id_smt: number;
  id_siswa: number;
  id_kelas: number;
}

export interface KelasStruktur {
  id_kelas: number;
  ketua: number | null;
  wakil_ketua: number | null;
  sekretaris_1: number | null;
  sekretaris_2: number | null;
  bendahara_1: number | null;
  bendahara_2: number | null;
  sie_ekstrakurikuler: number | null;
  sie_upacara: number | null;
  sie_olahraga: number | null;
  sie_keagamaan: number | null;
  sie_keamanan: number | null;
  sie_ketertiban: number | null;
  sie_kebersihan: number | null;
  sie_keindahan: number | null;
  sie_kesehatan: number | null;
  sie_kekeluargaan: number | null;
  sie_humas: number | null;
}

export interface KelasEkstra {
  id_kelas_ekstra: string;
  id_tp: number;
  id_smt: number;
  id_kelas: number;
  ekstra: number[];
}

export interface KelasJadwalKbm {
  id_kbm: number;
  id_tp: number;
  id_smt: number;
  id_kelas: number;
  kbm_jam_pel: number;
  kbm_jam_mulai: string;
  kbm_jml_mapel_hari: number;
  istirahat: Array<{ ist: number; dur: number }>;
}

export interface KelasJadwalMapel {
  id_jadwal: number;
  id_tp: number;
  id_smt: number;
  id_kelas: number;
  id_hari: number;
  jam_ke: number;
  id_mapel: number;
}

export interface KelasMateri {
  id_materi: number;
  id_tp: number;
  id_smt: number;
  kode_materi: string;
  id_guru: number;
  materi_kelas: number[];
  id_mapel: number;
  kode_mapel: string;
  judul_materi: string;
  isi_materi: string;
  file: Array<{ name: string; src: string; size?: number }>;
  link_file: string;
  tgl_mulai: string;
  created_on: string;
  updated_on: string;
  status: number;
  youtube: string;
  jenis: 1 | 2; // 1=materi, 2=tugas
}

export interface KelasJadwalMateri {
  id_kjm: string;
  id_tp: number;
  id_smt: number;
  id_materi: number;
  id_mapel: number;
  id_kelas: number;
  jadwal_materi: string;
  jenis: 1 | 2;
}

export interface LogMateri {
  id_log: string;
  log_time: string;
  id_siswa: number;
  jam_ke: number;
  id_materi: string; // matches id_kjm or id_materi
  id_mapel: number;
  log_type: number; // 1=opened, 2=submitted
  log_desc: string;
  text: string;
  file: Array<{ name: string; src: string }>;
  nilai: string;
  catatan: string;
  address: string;
  agent: string;
  device: string;
  finish_time: string;
}

export interface KelasCatatanMapel {
  id_catatan: number;
  id_tp: number;
  id_smt: number;
  type: number; // 1=semua siswa kelas, 2=per siswa
  id_siswa: number | null;
  id_mapel: number;
  id_kelas: number;
  id_guru: number;
  level: string; // 1=saran, 2=teguran, 3=peringatan, 4=prestasi
  tgl: string;
  text: string;
  readed: string;
  reading: number[];
  jml: number;
}

export interface KelasCatatanWali {
  id_catatan: number;
  id_tp: number;
  id_smt: number;
  type: number;
  level: string;
  tgl: string;
  id_siswa: number | null;
  id_kelas: number;
  text: string;
  readed: string;
  reading: number[];
  jml: number;
}

export interface CbtJenis {
  id_jenis: number;
  nama_jenis: string;
  kode_jenis: string;
}

export interface CbtRuang {
  id_ruang: number;
  nama_ruang: string;
  kode_ruang: string;
}

export interface CbtSesi {
  id_sesi: number;
  nama_sesi: string;
  kode_sesi: string;
  waktu_mulai: string;
  waktu_akhir: string;
  aktif: number;
}

export interface CbtSesiSiswa {
  siswa_id: number;
  kelas_id: number;
  ruang_id: number;
  sesi_id: number;
  tp_id: number;
  smt_id: number;
}

export interface CbtKelasRuang {
  id_kelas_ruang: string;
  id_kelas: number;
  id_ruang: number;
  id_sesi: number;
  id_tp: number;
  id_smt: number;
  set_siswa: number;
}

export interface CbtNomorPeserta {
  id_nomor: number;
  id_siswa: number;
  id_tp: number;
  id_smt: number;
  nomor_peserta: string;
}

export interface CbtBankSoal {
  id_bank: number;
  bank_jenis_id: number;
  bank_kode: string;
  bank_level: string;
  bank_kelas: number[];
  bank_mapel_id: number;
  bank_jurusan_id: number;
  bank_guru_id: number;
  bank_nama: string;
  kkm: number;
  jml_soal: number;
  jml_esai: number;
  tampil_pg: number;
  tampil_esai: number;
  bobot_pg: number;
  bobot_esai: number;
  opsi: number; // 3, 4, or 5
  date: string;
  status: number; // 1=aktif, 0=nonaktif
  soal_agama: string;
  id_tp: number;
  id_smt: number;
  deskripsi: string;
  jml_kompleks: number;
  tampil_kompleks: number;
  bobot_kompleks: number;
  jml_jodohkan: number;
  tampil_jodohkan: number;
  bobot_jodohkan: number;
  jml_isian: number;
  tampil_isian: number;
  bobot_isian: number;
  status_soal: number;
}

export interface JodohkanData {
  model: '1' | '2'; // 1=list, 2=table
  type: '1' | '2'; // 1=one-to-one, 2=many-to-many
  kiri: string[];
  kanan: string[];
  jawaban: Record<string, string[]>; // e.g. { "0": ["1"], "1": ["0"] }
}

export interface CbtSoal {
  id_soal: number;
  bank_id: number;
  mapel_id: number;
  jenis: 1 | 2 | 3 | 4 | 5; // 1=PG, 2=PG Kompleks, 3=Menjodohkan, 4=Isian Singkat, 5=Esai
  nomor_soal: number;
  file: string | null;
  file1: string | null;
  tipe_file: string | null;
  soal: string;
  opsi_a: string;
  opsi_b: string;
  opsi_c: string;
  opsi_d: string;
  opsi_e: string;
  file_a: string | null;
  file_b: string | null;
  file_c: string | null;
  file_d: string | null;
  file_e: string | null;
  jawaban: string; // "A" for PG; JSON string array ["A","C"] for Kompleks; JSON JodohkanData for Menjodohkan; text for Isian/Esai
  created_on: number;
  updated_on: number;
  tampilkan: number; // 1=tampilkan, 0=arsip
  deskripsi: string;
  kesulitan: number; // 1-10
  timer: number;
  timer_menit: number;
}

export interface CbtJadwal {
  id_jadwal: number;
  id_tp: number;
  id_smt: number;
  id_bank: number;
  id_jenis: number;
  tgl_mulai: string;
  tgl_selesai: string;
  durasi_ujian: number; // minutes
  pengawas: number[];
  acak_soal: number;
  acak_opsi: number;
  hasil_tampil: number;
  token: number;
  status: number; // 1=aktif, 0=nonaktif
  ulang: number;
  reset_login: number;
  rekap: number;
  jam_ke: number;
  jarak: number; // min minutes before finish
  time_create: string;
}

export interface CbtToken {
  id_token: number;
  token: string;
  auto: number;
  jarak: number;
  updated: string;
}

export interface CbtPengawas {
  id_pengawas: string;
  id_jadwal: number;
  id_tp: number;
  id_smt: number;
  id_ruang: number;
  id_sesi: number;
  id_guru: number[];
}

export interface CbtKop {
  id: number;
  jenis: 'kartu' | 'absensi' | 'berita';
  header_1: string;
  header_2: string;
  header_3: string;
  header_4: string;
  tanggal?: string;
  proktor?: string;
  pengawas_1?: string;
  pengawas_2?: string;
}

export interface CbtDurasiSiswa {
  id_durasi: number;
  id_siswa: number;
  id_jadwal: number;
  status: 0 | 1 | 2; // 0=belum, 1=sedang, 2=selesai
  lama_ujian: string; // HH:MM:SS
  mulai: string;
  selesai: string;
  reset: number;
  time_create: string;
}

export interface CbtSoalSiswa {
  id_soal_siswa: string;
  id_bank: number;
  id_jadwal: number;
  id_soal: number;
  id_siswa: number;
  jenis_soal: 1 | 2 | 3 | 4 | 5;
  no_soal_alias: number;
  opsi_alias_a: string;
  opsi_alias_b: string;
  opsi_alias_c: string;
  opsi_alias_d: string;
  opsi_alias_e: string;
  jawaban_alias: string;
  jawaban_siswa: string;
  jawaban_benar: string;
  point_essai: number;
  soal_end: number; // 1 = ragu-ragu
  point_soal: string;
  nilai_koreksi: string;
  nilai_otomatis: number; // 0=otomatis, 1=dari guru
  time_create: string;
}

export interface CbtNilai {
  id_nilai: number;
  pg_benar: number;
  pg_nilai: string;
  essai_nilai: string;
  id_siswa: number;
  id_jadwal: number;
  kompleks_nilai: string;
  jodohkan_nilai: string;
  isian_nilai: string;
  dikoreksi: number;
  time_create: string;
}

export interface CbtRekap {
  id_rekap: number;
  id_tp: number;
  tp: string;
  id_smt: number;
  smt: string;
  id_jadwal: number;
  id_jenis: number;
  kode_jenis: string;
  id_bank: number;
  bank_kelas: number[];
  bank_kode: string;
  bank_level: number;
  id_mapel: number;
  nama_mapel: string;
  kode: string;
  tgl_mulai: string;
  tgl_selesai: string;
  tampil_pg: number;
  tampil_esai: number;
  bobot_pg: number;
  bobot_esai: number;
  id_guru: number;
  nama_guru: string;
  nama_kelas: string;
}

export interface CbtRekapNilai {
  id_rekap_nilai: number;
  id_jadwal: number;
  id_tp: number;
  tp: string;
  id_smt: number;
  smt: string;
  id_jenis: number;
  kode_jenis: string;
  id_bank: number;
  id_mapel: number;
  id_siswa: number;
  id_kelas: number;
  kelas: string;
  mulai: string;
  selesai: string;
  durasi: string;
  bobot_pg: number;
  nilai_pg: string;
  bobot_esai: number;
  nilai_esai: string;
  kompleks_nilai?: string;
  jodohkan_nilai?: string;
  isian_nilai?: string;
  total_nilai?: string;
  id_guru: number;
  nama_siswa: string;
  no_peserta: string;
  time_create: string;
}

export interface LogUjian {
  id_log: number;
  log_time: string;
  id_siswa: number;
  id_jadwal: number;
  log_type: number; // 1=mulai, 2=selesai, 3=keluar tab/reset
  log_desc: string;
  address: string;
  agent: string;
  device: string;
  reset: number;
  finish_time: string;
}

export interface PostItem {
  id_post: number;
  dari: number;
  dari_group: number;
  kepada: string; // 'all', 'guru', 'siswa', or kelas
  text: string;
  tanggal: string;
  updated: string;
}

export interface PostComment {
  id_comment: number;
  id_post: number;
  dari: number;
  dari_group: number;
  text: string;
  tanggal: string;
  type: string;
}

export interface PostReply {
  id_reply: number;
  id_comment: number;
  dari: number;
  dari_group: number;
  text: string;
  tanggal: string;
  type: string;
}

export interface RunningText {
  id_text: number;
  text: string;
}

export interface RaporAdminSetting {
  id_setting: number;
  id_tp: number;
  id_smt: number;
  kkm_tunggal: number;
  kkm: number;
  bobot_ph: number;
  bobot_pts: number;
  bobot_pas: number;
  bobot_absen: number;
  tgl_rapor_akhir: string;
  tgl_rapor_kelas_akhir: string;
  tgl_rapor_pts: string;
  nip_kepsek: number;
  nip_walikelas: number;
}

export interface RaporKkm {
  id_kkm: number;
  kkm: number;
  bobot_ph: number;
  bobot_pts: number;
  bobot_pas: number;
  bobot_absen: number;
  beban_jam: number;
  id_tp: number;
  id_smt: number;
  jenis: number;
  id_kelas: number;
  id_mapel: number;
}

export interface RaporKikd {
  id_kikd: number;
  id_mapel_kelas: number; // id_mapel
  aspek: 1 | 2; // 1=Pengetahuan, 2=Keterampilan
  id_tp: number;
  id_smt: number;
  materi_kikd: string;
}

export interface RaporNilaiHarian {
  id_nilai_harian: number;
  id_siswa: number;
  id_mapel: number;
  id_kelas: number;
  id_tp: number;
  id_smt: number;
  p1: string; p2: string; p3: string; p4: string; p5: string; p6: string; p7: string; p8: string;
  p_rata_rata: string;
  p_predikat: string;
  p_deskripsi: string;
  k1: string; k2: string; k3: string; k4: string; k5: string; k6: string; k7: string; k8: string;
  k_rata_rata: string;
  k_predikat: string;
  k_deskripsi: string;
  jml: number;
}

export interface RaporNilaiPts {
  id_nilai_pts: number;
  id_mapel: number;
  id_kelas: number;
  id_siswa: number;
  id_tp: number;
  id_smt: number;
  nilai: number;
  predikat: string;
}

export interface RaporNilaiAkhir {
  id_nilai_akhir: number;
  id_mapel: number;
  id_kelas: number;
  id_siswa: number;
  id_tp: number;
  id_smt: number;
  nilai: number; // PAS
  akhir: number; // Nilai Akhir
  predikat: string;
}

export interface RaporNilaiEkstra {
  id_nilai_ekstra: number;
  id_ekstra: number;
  id_kelas: number;
  id_siswa: number;
  id_tp: number;
  id_smt: number;
  nilai: number;
  predikat: string;
  deskripsi: string;
}

export interface RaporDataSikap {
  id_sikap: number;
  id_tp: number;
  id_smt: number;
  id_kelas: number;
  jenis: 1 | 2; // 1=spiritual, 2=sosial
  kode: number;
  sikap: string;
}

export interface RaporNilaiSikap {
  id_nilai_sikap: number;
  id_siswa: number;
  id_kelas: number;
  id_tp: number;
  id_smt: number;
  jenis: 1 | 2;
  nilai: { predikat: string; sl1: string; sl2: string; pb: string };
  deskripsi: string;
}

export interface RaporPrestasi {
  id_ranking: number;
  id_kelas: number;
  id_siswa: number;
  id_tp: number;
  id_smt: number;
  ranking: number;
  deskripsi: string;
  p1: string; p1_desk: string;
  p2: string; p2_desk: string;
  p3: string; p3_desk: string;
}

export interface RaporDataFisik {
  id_fisik: number;
  id_kelas: number;
  id_tp: number;
  id_smt: number;
  nama_fisik: string;
}

export interface RaporFisik {
  id_fisik: number;
  id_kelas: number;
  id_siswa: number;
  id_tp: number;
  id_smt: number;
  kondisi: { penglihatan: string; pendengaran: string; gigi: string; lain: string };
  tinggi: number;
  berat: number;
}

export interface RaporDataCatatan {
  id_catatan: number;
  id_tp: number;
  id_smt: number;
  id_kelas: number;
  jenis: number;
  kode: number;
  deskripsi: string;
  rank: string;
}

export interface RaporCatatanWali {
  id_catatan_wali: number;
  id_tp: number;
  id_smt: number;
  id_kelas: number;
  id_siswa: number;
  nilai: { sakit: number; izin: number; alpa: number };
  deskripsi: string;
}

export interface RaporNaik {
  id_naik: number;
  id_tp: number;
  id_smt: number;
  id_siswa: number;
  naik: number; // 1=Naik/Lulus, 0=Tinggal
}

export interface MasterHariEfektif {
  id_hari_efektif: number;
  jml_hari_efektif: number;
}

export interface BukuInduk {
  id_siswa: number;
  uid: string;
  nisn: string;
  nis: string;
  nama: string;
  jenis_kelamin: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  agama: string;
  status_keluarga: string;
  anak_ke: number;
  alamat: string;
  hp: string;
  nama_ayah: string;
  nama_ibu: string;
  sekolah_asal: string;
  kelas_awal: number;
  tahun_masuk: string;
  tahun_lulus: string;
  no_ijazah: string;
  status: number; // 1=aktif, 2=lulus/alumni, 3=pindah, 4=keluar
}

export interface SystemLog {
  id_log: number;
  log_time: string;
  id_user: number;
  id_group: number;
  name_group: string;
  log_type: number;
  log_desc: string;
  address: string;
  agent: string;
  device: string;
}

export interface GarudaDatabase {
  setting: SchoolSetting;
  api_setting: ApiSetting;
  api_token: ApiToken[];
  bulan: Bulan[];
  hari: Hari[];
  groups: Group[];
  users: UserAccount[];
  users_groups: UserGroup[];
  users_profile: UserProfile[];
  level_guru: LevelGuru[];
  level_kelas: LevelKelas[];
  master_tp: MasterTp[];
  master_smt: MasterSmt[];
  master_jurusan: MasterJurusan[];
  master_kelompok_mapel: MasterKelompokMapel[];
  master_mapel: MasterMapel[];
  master_ekstra: MasterEkstra[];
  master_guru: MasterGuru[];
  jabatan_guru: JabatanGuru[];
  master_kelas: MasterKelas[];
  master_siswa: MasterSiswa[];
  kelas_siswa: KelasSiswa[];
  kelas_struktur: KelasStruktur[];
  kelas_ekstra: KelasEkstra[];
  kelas_jadwal_kbm: KelasJadwalKbm[];
  kelas_jadwal_mapel: KelasJadwalMapel[];
  kelas_materi: KelasMateri[];
  kelas_jadwal_materi: KelasJadwalMateri[];
  log_materi: LogMateri[];
  kelas_catatan_mapel: KelasCatatanMapel[];
  kelas_catatan_wali: KelasCatatanWali[];
  cbt_jenis: CbtJenis[];
  cbt_ruang: CbtRuang[];
  cbt_sesi: CbtSesi[];
  cbt_sesi_siswa: CbtSesiSiswa[];
  cbt_kelas_ruang: CbtKelasRuang[];
  cbt_nomor_peserta: CbtNomorPeserta[];
  cbt_bank_soal: CbtBankSoal[];
  cbt_soal: CbtSoal[];
  cbt_jadwal: CbtJadwal[];
  cbt_token: CbtToken;
  cbt_pengawas: CbtPengawas[];
  cbt_kop_kartu: CbtKop;
  cbt_kop_absensi: CbtKop;
  cbt_kop_berita: CbtKop;
  cbt_durasi_siswa: CbtDurasiSiswa[];
  cbt_soal_siswa: CbtSoalSiswa[];
  cbt_nilai: CbtNilai[];
  cbt_rekap: CbtRekap[];
  cbt_rekap_nilai: CbtRekapNilai[];
  log_ujian: LogUjian[];
  post: PostItem[];
  post_comments: PostComment[];
  post_reply: PostReply[];
  running_text: RunningText[];
  rapor_admin_setting: RaporAdminSetting[];
  rapor_kkm: RaporKkm[];
  rapor_kikd: RaporKikd[];
  rapor_nilai_harian: RaporNilaiHarian[];
  rapor_nilai_pts: RaporNilaiPts[];
  rapor_nilai_akhir: RaporNilaiAkhir[];
  rapor_nilai_ekstra: RaporNilaiEkstra[];
  rapor_data_sikap: RaporDataSikap[];
  rapor_nilai_sikap: RaporNilaiSikap[];
  rapor_prestasi: RaporPrestasi[];
  rapor_data_fisik: RaporDataFisik[];
  rapor_fisik: RaporFisik[];
  rapor_data_catatan: RaporDataCatatan[];
  rapor_catatan_wali: RaporCatatanWali[];
  rapor_naik: RaporNaik[];
  master_hari_efektif: MasterHariEfektif[];
  buku_induk: BukuInduk[];
  log: SystemLog[];
}

export interface AuthSession {
  token: string;
  role: RoleName;
  user: Omit<UserAccount, 'password_hash'>;
  profile: UserProfile;
  guru?: MasterGuru & { jabatan?: JabatanGuru };
  siswa?: MasterSiswa & { id_kelas?: number; nama_kelas?: string; nomor_peserta?: string; ruang?: CbtRuang; sesi?: CbtSesi };
}
