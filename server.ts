import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { createServer as createViteServer } from 'vite';
import type { CbtSoalSiswa, GarudaDatabase, RoleName } from './src/types/garuda.ts';
import {
  buildAuthSession,
  createSession,
  deleteSession,
  generateSqlBackup,
  getDb,
  getSessionMeta,
  nextId,
  nowTimestamp,
  recalculateExamScore,
  replaceDb,
  resetDb,
  saveDb,
} from './server/store.ts';

const PORT = 3000;

function extractToken(req: express.Request): string | undefined {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return undefined;
}

function getClientSession(req: express.Request) {
  const token = extractToken(req);
  const meta = getSessionMeta(token);
  if (!meta) return null;
  return { token: token!, ...meta };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Ensure DB is initialized on boot
  getDb();

  // --- AUTH ---
  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    if (!username || !password) {
      return res.status(400).json({ error: 'Username dan password wajib diisi.' });
    }
    const db = getDb();
    const user = db.users.find(
      (u) => u.username.toLowerCase() === username.trim().toLowerCase() || u.email.toLowerCase() === username.trim().toLowerCase()
    );
    if (!user || user.active === 0) {
      return res.status(401).json({ error: 'Akun tidak ditemukan atau tidak aktif.' });
    }
    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Password salah.' });
    }
    const ug = db.users_groups.find((g) => g.user_id === user.id);
    const grp = db.groups.find((g) => g.id === ug?.group_id);
    const role: RoleName = grp?.name ?? 'siswa';

    user.last_login = Math.floor(Date.now() / 1000);
    db.log.unshift({
      id_log: nextId(db.log, 'id_log'),
      log_time: nowTimestamp(),
      id_user: user.id,
      id_group: grp?.id ?? 3,
      name_group: role,
      log_type: 1,
      log_desc: `Login berhasil (${user.username})`,
      address: req.ip || '127.0.0.1',
      agent: req.headers['user-agent'] || 'Web',
      device: 'Browser',
    });
    if (db.log.length > 200) db.log.length = 200;
    saveDb();

    const token = createSession(user.id, role);
    const session = buildAuthSession(token, user.id, role);
    return res.json(session);
  });

  app.post('/api/auth/logout', (req, res) => {
    deleteSession(extractToken(req));
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const meta = getClientSession(req);
    if (!meta) return res.status(401).json({ error: 'Sesi tidak valid.' });
    const session = buildAuthSession(meta.token, meta.userId, meta.role);
    if (!session) return res.status(401).json({ error: 'Pengguna tidak ditemukan.' });
    return res.json(session);
  });

  // --- BOOTSTRAP & PUBLIC INFO ---
  app.get('/api/public-info', (_req, res) => {
    const db = getDb();
    res.json({
      setting: db.setting,
      running_text: db.running_text,
      tp_active: db.master_tp.find((t) => t.active === 1),
      smt_active: db.master_smt.find((s) => s.active === 1),
    });
  });

  app.get('/api/bootstrap', (req, res) => {
    const meta = getClientSession(req);
    if (!meta) return res.status(401).json({ error: 'Unauthorized' });
    const db = getDb();
    // Strip password hashes before sending to client
    const safeUsers = db.users.map(({ password_hash: _p, ...u }) => u);
    return res.json({
      ...db,
      users: safeUsers,
    });
  });

  app.get('/api/master-sql', (req, res) => {
    const meta = getClientSession(req);
    if (!meta) return res.status(401).json({ error: 'Unauthorized' });
    const sqlPath = path.resolve(process.cwd(), 'data/sql/master.sql');
    const jsonPath = path.resolve(process.cwd(), 'data/sql/database.json');
    const sql = fs.existsSync(sqlPath) ? fs.readFileSync(sqlPath, 'utf-8') : '';
    const schemaJson = fs.existsSync(jsonPath) ? JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) : {};
    res.json({
      tableCount: Object.keys(schemaJson).length,
      tables: Object.keys(schemaJson),
      sqlPreview: sql.slice(0, 35000),
      totalSqlBytes: Buffer.byteLength(sql, 'utf-8'),
    });
  });

  // --- DATA UMUM: TAHUN PELAJARAN & SEMESTER ---
  app.post('/api/tp', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { id_tp, tahun, active } = req.body;
    if (active === 1) {
      db.master_tp.forEach((t) => (t.active = 0));
    }
    if (id_tp) {
      const item = db.master_tp.find((t) => t.id_tp === Number(id_tp));
      if (!item) return res.status(404).json({ error: 'Not found' });
      item.tahun = tahun ?? item.tahun;
      if (active !== undefined) item.active = Number(active);
    } else {
      db.master_tp.push({ id_tp: nextId(db.master_tp, 'id_tp'), tahun, active: Number(active ?? 0) });
    }
    saveDb();
    res.json(db.master_tp);
  });

  app.post('/api/tp/activate/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const id = Number(req.params.id);
    db.master_tp.forEach((t) => (t.active = t.id_tp === id ? 1 : 0));
    saveDb();
    res.json(db.master_tp);
  });

  app.delete('/api/tp/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.master_tp = db.master_tp.filter((t) => t.id_tp !== Number(req.params.id));
    saveDb();
    res.json(db.master_tp);
  });

  app.post('/api/smt/activate/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const id = Number(req.params.id);
    db.master_smt.forEach((s) => (s.active = s.id_smt === id ? 1 : 0));
    saveDb();
    res.json(db.master_smt);
  });

  // --- MAPEL, JURUSAN, EKSTRA ---
  app.post('/api/mapel', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    if (b.id_mapel) {
      const idx = db.master_mapel.findIndex((m) => m.id_mapel === Number(b.id_mapel));
      if (idx >= 0) db.master_mapel[idx] = { ...db.master_mapel[idx], ...b, id_mapel: Number(b.id_mapel) };
    } else {
      db.master_mapel.push({
        id_mapel: nextId(db.master_mapel, 'id_mapel'),
        nama_mapel: b.nama_mapel,
        kode: b.kode,
        kelompok: b.kelompok || 'A',
        bobot_p: Number(b.bobot_p ?? 0),
        bobot_k: Number(b.bobot_k ?? 0),
        jenjang: Number(b.jenjang ?? 1),
        urutan: Number(b.urutan ?? 1),
        status: Number(b.status ?? 1),
        deletable: 1,
        urutan_tampil: Number(b.urutan_tampil ?? db.master_mapel.length + 1),
      });
    }
    saveDb();
    res.json(db.master_mapel);
  });

  app.delete('/api/mapel/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.master_mapel = db.master_mapel.filter((m) => m.id_mapel !== Number(req.params.id));
    saveDb();
    res.json(db.master_mapel);
  });

  app.post('/api/jurusan', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    if (b.id_jurusan !== undefined && b.id_jurusan !== null && b.id_jurusan !== '') {
      const idx = db.master_jurusan.findIndex((j) => j.id_jurusan === Number(b.id_jurusan));
      if (idx >= 0) db.master_jurusan[idx] = { ...db.master_jurusan[idx], ...b };
    } else {
      db.master_jurusan.push({
        id_jurusan: nextId(db.master_jurusan, 'id_jurusan'),
        nama_jurusan: b.nama_jurusan,
        kode_jurusan: b.kode_jurusan,
        mapel_peminatan: b.mapel_peminatan ?? null,
        status: Number(b.status ?? 1),
        deletable: 1,
      });
    }
    saveDb();
    res.json(db.master_jurusan);
  });

  app.delete('/api/jurusan/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.master_jurusan = db.master_jurusan.filter((j) => j.id_jurusan !== Number(req.params.id));
    saveDb();
    res.json(db.master_jurusan);
  });

  app.post('/api/ekstra', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    if (b.id_ekstra) {
      const idx = db.master_ekstra.findIndex((e) => e.id_ekstra === Number(b.id_ekstra));
      if (idx >= 0) db.master_ekstra[idx] = { ...db.master_ekstra[idx], ...b };
    } else {
      db.master_ekstra.push({
        id_ekstra: nextId(db.master_ekstra, 'id_ekstra'),
        nama_ekstra: b.nama_ekstra,
        kode_ekstra: b.kode_ekstra,
      });
    }
    saveDb();
    res.json(db.master_ekstra);
  });

  app.delete('/api/ekstra/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.master_ekstra = db.master_ekstra.filter((e) => e.id_ekstra !== Number(req.params.id));
    saveDb();
    res.json(db.master_ekstra);
  });

  // --- KELAS / ROMBEL ---
  app.post('/api/kelas', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    let id_kelas = Number(b.id_kelas || 0);
    if (id_kelas) {
      const idx = db.master_kelas.findIndex((k) => k.id_kelas === id_kelas);
      if (idx >= 0) db.master_kelas[idx] = { ...db.master_kelas[idx], ...b, id_kelas };
    } else {
      id_kelas = nextId(db.master_kelas, 'id_kelas');
      db.master_kelas.push({
        id_kelas,
        id_tp: Number(b.id_tp ?? activeTp),
        id_smt: Number(b.id_smt ?? activeSmt),
        nama_kelas: b.nama_kelas,
        kode_kelas: b.kode_kelas || b.nama_kelas,
        jurusan_id: Number(b.jurusan_id ?? 0),
        level_id: Number(b.level_id ?? 7),
        guru_id: Number(b.guru_id ?? 0),
        siswa_id: b.siswa_id ? Number(b.siswa_id) : null,
        jumlah_siswa: Array.isArray(b.jumlah_siswa) ? b.jumlah_siswa : [],
        set_siswa: '1',
      });
    }
    // Sync kelas_siswa when jumlah_siswa provided
    if (Array.isArray(b.jumlah_siswa)) {
      db.kelas_siswa = db.kelas_siswa.filter(
        (ks) => !(ks.id_kelas === id_kelas && ks.id_tp === activeTp && ks.id_smt === activeSmt)
      );
      for (const sid of b.jumlah_siswa as number[]) {
        db.kelas_siswa.push({
          id_kelas_siswa: nextId(db.kelas_siswa, 'id_kelas_siswa'),
          id_tp: activeTp,
          id_smt: activeSmt,
          id_siswa: Number(sid),
          id_kelas,
        });
      }
    }
    saveDb();
    res.json({ master_kelas: db.master_kelas, kelas_siswa: db.kelas_siswa });
  });

  app.delete('/api/kelas/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const id = Number(req.params.id);
    db.master_kelas = db.master_kelas.filter((k) => k.id_kelas !== id);
    db.kelas_siswa = db.kelas_siswa.filter((ks) => ks.id_kelas !== id);
    saveDb();
    res.json({ master_kelas: db.master_kelas, kelas_siswa: db.kelas_siswa });
  });

  // --- SISWA ---
  app.post('/api/siswa', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    let id_siswa = Number(b.id_siswa || 0);
    if (id_siswa) {
      const idx = db.master_siswa.findIndex((s) => s.id_siswa === id_siswa);
      if (idx >= 0) db.master_siswa[idx] = { ...db.master_siswa[idx], ...b, id_siswa };
    } else {
      id_siswa = nextId(db.master_siswa, 'id_siswa');
      const username = b.username || `siswa${id_siswa}`;
      const newSiswa = {
        id_siswa,
        nisn: b.nisn || `009${String(id_siswa).padStart(7, '0')}`,
        nis: b.nis || `2223${String(id_siswa).padStart(5, '0')}`,
        nama: b.nama,
        jenis_kelamin: (b.jenis_kelamin || 'L') as 'L' | 'P',
        username,
        password: '',
        kelas_awal: Number(b.kelas_awal ?? 7),
        tahun_masuk: b.tahun_masuk || '2022',
        sekolah_asal: b.sekolah_asal || '',
        tempat_lahir: b.tempat_lahir || '',
        tanggal_lahir: b.tanggal_lahir || '',
        agama: b.agama || 'Islam',
        hp: b.hp || '',
        email: b.email || `${username}@siswa.garudacbt.sch.id`,
        foto: b.jenis_kelamin === 'P' ? '/garuda/img/siswa-p.png' : '/garuda/img/siswa-l.png',
        anak_ke: b.anak_ke ? Number(b.anak_ke) : 1,
        status_keluarga: '1',
        alamat: b.alamat || '',
        rt: b.rt || '',
        rw: b.rw || '',
        kelurahan: b.kelurahan || '',
        kecamatan: b.kecamatan || '',
        kabupaten: b.kabupaten || '',
        provinsi: b.provinsi || '',
        kode_pos: b.kode_pos ? Number(b.kode_pos) : null,
        nama_ayah: b.nama_ayah || '', tgl_lahir_ayah: '', pendidikan_ayah: '', pekerjaan_ayah: '', nohp_ayah: '', alamat_ayah: '',
        nama_ibu: b.nama_ibu || '', tgl_lahir_ibu: '', pendidikan_ibu: '', pekerjaan_ibu: '', nohp_ibu: '', alamat_ibu: '',
        nama_wali: b.nama_wali || '', tgl_lahir_wali: '', pendidikan_wali: '', pekerjaan_wali: '', nohp_wali: '', alamat_wali: '',
        nik: b.nik || '', warga_negara: 'WNI', uid: `uid-siswa-${id_siswa}`, active: 1,
      };
      db.master_siswa.push(newSiswa);
      // Also create user account automatically
      const newUserId = nextId(db.users, 'id');
      db.users.push({
        id: newUserId,
        username,
        email: newSiswa.email,
        password_hash: bcrypt.hashSync(b.raw_password || 'siswa123', 8),
        first_name: newSiswa.nama.split(' ')[0],
        last_name: newSiswa.nama.split(' ').slice(1).join(' '),
        company: '',
        phone: newSiswa.hp,
        active: 1,
        created_on: Math.floor(Date.now() / 1000),
        last_login: null,
      });
      db.users_groups.push({ id: nextId(db.users_groups, 'id'), user_id: newUserId, group_id: 3 });
    }
    if (b.id_kelas) {
      const id_kelas = Number(b.id_kelas);
      db.kelas_siswa = db.kelas_siswa.filter((ks) => !(ks.id_siswa === id_siswa && ks.id_tp === activeTp && ks.id_smt === activeSmt));
      db.kelas_siswa.push({
        id_kelas_siswa: nextId(db.kelas_siswa, 'id_kelas_siswa'),
        id_tp: activeTp,
        id_smt: activeSmt,
        id_siswa,
        id_kelas,
      });
      const kls = db.master_kelas.find((k) => k.id_kelas === id_kelas);
      if (kls && !kls.jumlah_siswa.includes(id_siswa)) {
        kls.jumlah_siswa.push(id_siswa);
      }
    }
    saveDb();
    res.json({ master_siswa: db.master_siswa, kelas_siswa: db.kelas_siswa });
  });

  app.post('/api/siswa/bulk-import', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const rows = (req.body.rows || []) as Array<Record<string, any>>;
    let imported = 0;
    for (const r of rows) {
      if (!r.nama) continue;
      const id_siswa = nextId(db.master_siswa, 'id_siswa');
      const username = String(r.username || `siswa${id_siswa}`);
      db.master_siswa.push({
        id_siswa,
        nisn: String(r.nisn || `009${String(id_siswa).padStart(7, '0')}`),
        nis: String(r.nis || `2223${String(id_siswa).padStart(5, '0')}`),
        nama: String(r.nama),
        jenis_kelamin: (String(r.jenis_kelamin || 'L').toUpperCase().startsWith('P') ? 'P' : 'L'),
        username,
        password: '',
        kelas_awal: Number(r.kelas_awal || 7),
        tahun_masuk: String(r.tahun_masuk || '2022'),
        sekolah_asal: String(r.sekolah_asal || ''),
        tempat_lahir: String(r.tempat_lahir || ''),
        tanggal_lahir: String(r.tanggal_lahir || ''),
        agama: String(r.agama || 'Islam'),
        hp: String(r.hp || ''),
        email: String(r.email || `${username}@siswa.garudacbt.sch.id`),
        foto: String(r.jenis_kelamin || 'L').toUpperCase().startsWith('P') ? '/garuda/img/siswa-p.png' : '/garuda/img/siswa-l.png',
        anak_ke: 1, status_keluarga: '1', alamat: String(r.alamat || ''), rt: '', rw: '', kelurahan: '', kecamatan: '', kabupaten: '', provinsi: '', kode_pos: null,
        nama_ayah: String(r.nama_ayah || ''), tgl_lahir_ayah: '', pendidikan_ayah: '', pekerjaan_ayah: '', nohp_ayah: '', alamat_ayah: '',
        nama_ibu: String(r.nama_ibu || ''), tgl_lahir_ibu: '', pendidikan_ibu: '', pekerjaan_ibu: '', nohp_ibu: '', alamat_ibu: '',
        nama_wali: '', tgl_lahir_wali: '', pendidikan_wali: '', pekerjaan_wali: '', nohp_wali: '', alamat_wali: '',
        nik: String(r.nik || ''), warga_negara: 'WNI', uid: `uid-siswa-${id_siswa}`, active: 1,
      });
      const newUserId = nextId(db.users, 'id');
      db.users.push({
        id: newUserId,
        username,
        email: `${username}@siswa.garudacbt.sch.id`,
        password_hash: bcrypt.hashSync('siswa123', 8),
        first_name: String(r.nama),
        last_name: '',
        company: '',
        phone: String(r.hp || ''),
        active: 1,
        created_on: Math.floor(Date.now() / 1000),
        last_login: null,
      });
      db.users_groups.push({ id: nextId(db.users_groups, 'id'), user_id: newUserId, group_id: 3 });
      imported++;
    }
    saveDb();
    res.json({ imported, master_siswa: db.master_siswa });
  });

  app.delete('/api/siswa/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const id = Number(req.params.id);
    db.master_siswa = db.master_siswa.filter((s) => s.id_siswa !== id);
    db.kelas_siswa = db.kelas_siswa.filter((ks) => ks.id_siswa !== id);
    saveDb();
    res.json(db.master_siswa);
  });

  // --- GURU ---
  app.post('/api/guru', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    let id_guru = Number(b.id_guru || 0);
    if (id_guru) {
      const idx = db.master_guru.findIndex((g) => g.id_guru === id_guru);
      if (idx >= 0) db.master_guru[idx] = { ...db.master_guru[idx], ...b, id_guru };
    } else {
      id_guru = nextId(db.master_guru, 'id_guru');
      const username = b.username || `guru${id_guru}`;
      const newUserId = nextId(db.users, 'id');
      db.users.push({
        id: newUserId,
        username,
        email: b.email || `${username}@garudacbt.sch.id`,
        password_hash: bcrypt.hashSync(b.raw_password || 'guru123', 8),
        first_name: b.nama_guru,
        last_name: '',
        company: db.setting.sekolah,
        phone: b.no_hp || '',
        active: 1,
        created_on: Math.floor(Date.now() / 1000),
        last_login: null,
      });
      db.users_groups.push({ id: nextId(db.users_groups, 'id'), user_id: newUserId, group_id: 2 });
      db.users_profile.push({
        id_user: newUserId,
        nama_lengkap: b.nama_guru,
        jabatan: b.tgs_tambahan || 'Guru Mapel',
        level_access: 2,
        foto: '/garuda/img/guru.png',
      });
      db.master_guru.push({
        id_guru,
        id_user: newUserId,
        nip: b.nip || '',
        nama_guru: b.nama_guru,
        email: b.email || `${username}@garudacbt.sch.id`,
        kode_guru: b.kode_guru || `GR${String(id_guru).padStart(2, '0')}`,
        username,
        password: '',
        no_ktp: b.no_ktp || '', tempat_lahir: b.tempat_lahir || '', tgl_lahir: b.tgl_lahir || '',
        jenis_kelamin: b.jenis_kelamin || 'L', agama: b.agama || 'Islam', no_hp: b.no_hp || '',
        alamat_jalan: b.alamat_jalan || '', rt_rw: '', dusun: '', kelurahan: '', kecamatan: '', kabupaten: '', provinsi: '',
        kode_pos: null, kewarganegaraan: 'WNI', nuptk: b.nuptk || '', jenis_ptk: 'Guru Mapel',
        tgs_tambahan: b.tgs_tambahan || '', status_pegawai: b.status_pegawai || 'PNS', status_aktif: 'Aktif',
        status_nikah: '', tmt: '', keahlian_isyarat: 'Tidak', npwp: '', foto: '/garuda/img/guru.png',
      });
    }
    if (b.id_jabatan) {
      const jid = `${id_guru}-${activeTp}-${activeSmt}`;
      const jIdx = db.jabatan_guru.findIndex((j) => j.id_jabatan_guru === jid);
      const jObj = {
        id_jabatan_guru: jid,
        id_guru,
        id_jabatan: Number(b.id_jabatan),
        id_kelas: Number(b.id_kelas_wali || 0),
        mapel_kelas: Array.isArray(b.mapel_kelas) ? b.mapel_kelas : [],
        ekstra_kelas: Array.isArray(b.ekstra_kelas) ? b.ekstra_kelas : [],
        id_tp: activeTp,
        id_smt: activeSmt,
      };
      if (jIdx >= 0) db.jabatan_guru[jIdx] = jObj;
      else db.jabatan_guru.push(jObj);
    }
    saveDb();
    res.json({ master_guru: db.master_guru, jabatan_guru: db.jabatan_guru });
  });

  app.delete('/api/guru/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const id = Number(req.params.id);
    db.master_guru = db.master_guru.filter((g) => g.id_guru !== id);
    db.jabatan_guru = db.jabatan_guru.filter((j) => j.id_guru !== id);
    saveDb();
    res.json(db.master_guru);
  });

  // --- E-LEARNING: JADWAL, MATERI, TUGAS, CATATAN, STRUKTUR ---
  app.post('/api/kelas/jadwal', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { kbm, slots } = req.body;
    if (kbm) {
      const idx = db.kelas_jadwal_kbm.findIndex(
        (k) => k.id_kelas === kbm.id_kelas && k.id_tp === kbm.id_tp && k.id_smt === kbm.id_smt
      );
      if (idx >= 0) db.kelas_jadwal_kbm[idx] = { ...db.kelas_jadwal_kbm[idx], ...kbm };
      else db.kelas_jadwal_kbm.push({ ...kbm, id_kbm: nextId(db.kelas_jadwal_kbm, 'id_kbm') });
    }
    if (Array.isArray(slots)) {
      for (const s of slots) {
        const idx = db.kelas_jadwal_mapel.findIndex(
          (m) =>
            m.id_kelas === s.id_kelas &&
            m.id_hari === s.id_hari &&
            m.jam_ke === s.jam_ke &&
            m.id_tp === s.id_tp &&
            m.id_smt === s.id_smt
        );
        if (idx >= 0) db.kelas_jadwal_mapel[idx].id_mapel = Number(s.id_mapel);
        else {
          db.kelas_jadwal_mapel.push({
            id_jadwal: nextId(db.kelas_jadwal_mapel, 'id_jadwal'),
            id_tp: s.id_tp,
            id_smt: s.id_smt,
            id_kelas: s.id_kelas,
            id_hari: s.id_hari,
            jam_ke: s.jam_ke,
            id_mapel: Number(s.id_mapel),
          });
        }
      }
    }
    saveDb();
    res.json({ kelas_jadwal_kbm: db.kelas_jadwal_kbm, kelas_jadwal_mapel: db.kelas_jadwal_mapel });
  });

  app.post('/api/kelas/materi', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    const mapel = db.master_mapel.find((m) => m.id_mapel === Number(b.id_mapel));
    if (b.id_materi) {
      const idx = db.kelas_materi.findIndex((m) => m.id_materi === Number(b.id_materi));
      if (idx >= 0) {
        db.kelas_materi[idx] = {
          ...db.kelas_materi[idx],
          ...b,
          kode_mapel: mapel?.kode ?? db.kelas_materi[idx].kode_mapel,
          updated_on: nowTimestamp(),
        };
      }
    } else {
      const id_materi = nextId(db.kelas_materi, 'id_materi');
      db.kelas_materi.push({
        id_materi,
        id_tp: activeTp,
        id_smt: activeSmt,
        kode_materi: b.kode_materi || `${b.jenis === 2 ? 'TUG' : 'MAT'}-${mapel?.kode ?? 'MP'}-${id_materi}`,
        id_guru: Number(b.id_guru || 1),
        materi_kelas: Array.isArray(b.materi_kelas) ? b.materi_kelas : [1],
        id_mapel: Number(b.id_mapel || 8),
        kode_mapel: mapel?.kode ?? 'MTK',
        judul_materi: b.judul_materi,
        isi_materi: b.isi_materi || '',
        file: b.file || [],
        link_file: b.link_file || '',
        tgl_mulai: b.tgl_mulai || nowTimestamp(),
        created_on: nowTimestamp(),
        updated_on: nowTimestamp(),
        status: Number(b.status ?? 1),
        youtube: b.youtube || '',
        jenis: Number(b.jenis ?? 1) as 1 | 2,
      });
    }
    saveDb();
    res.json(db.kelas_materi);
  });

  app.delete('/api/kelas/materi/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const id = Number(req.params.id);
    db.kelas_materi = db.kelas_materi.filter((m) => m.id_materi !== id);
    db.kelas_jadwal_materi = db.kelas_jadwal_materi.filter((k) => k.id_materi !== id);
    saveDb();
    res.json({ kelas_materi: db.kelas_materi, kelas_jadwal_materi: db.kelas_jadwal_materi });
  });

  app.post('/api/kelas/jadwal-materi', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    const id_kjm = b.id_kjm || `kjm-${b.id_materi}-${b.id_kelas}-${Date.now()}`;
    const idx = db.kelas_jadwal_materi.findIndex((k) => k.id_kjm === id_kjm);
    const item = {
      id_kjm,
      id_tp: activeTp,
      id_smt: activeSmt,
      id_materi: Number(b.id_materi),
      id_mapel: Number(b.id_mapel),
      id_kelas: Number(b.id_kelas),
      jadwal_materi: b.jadwal_materi,
      jenis: Number(b.jenis ?? 1) as 1 | 2,
    };
    if (idx >= 0) db.kelas_jadwal_materi[idx] = item;
    else db.kelas_jadwal_materi.push(item);
    saveDb();
    res.json(db.kelas_jadwal_materi);
  });

  app.post('/api/kelas/log-materi', (req, res) => {
    const meta = getClientSession(req);
    if (!meta) return res.status(401).json({ error: 'Unauthorized' });
    const db = getDb();
    const b = req.body;
    const existing = db.log_materi.find(
      (l) => l.id_siswa === Number(b.id_siswa) && l.id_materi === String(b.id_materi)
    );
    if (existing) {
      if (b.text !== undefined) existing.text = b.text;
      if (b.nilai !== undefined) existing.nilai = String(b.nilai);
      if (b.catatan !== undefined) existing.catatan = b.catatan;
      if (b.log_type !== undefined) existing.log_type = Number(b.log_type);
      existing.finish_time = nowTimestamp();
    } else {
      db.log_materi.push({
        id_log: `log-${b.id_siswa}-${Date.now()}`,
        log_time: nowTimestamp(),
        id_siswa: Number(b.id_siswa),
        jam_ke: Number(b.jam_ke ?? 1),
        id_materi: String(b.id_materi),
        id_mapel: Number(b.id_mapel ?? 0),
        log_type: Number(b.log_type ?? 2),
        log_desc: b.log_desc || 'Mengakses / mengumpulkan tugas',
        text: b.text || '',
        file: b.file || [],
        nilai: b.nilai !== undefined ? String(b.nilai) : '',
        catatan: b.catatan || '',
        address: req.ip || '127.0.0.1',
        agent: 'Browser',
        device: 'Web',
        finish_time: nowTimestamp(),
      });
    }
    saveDb();
    res.json(db.log_materi);
  });

  app.post('/api/kelas/catatan', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    if (b.scope === 'wali') {
      db.kelas_catatan_wali.unshift({
        id_catatan: nextId(db.kelas_catatan_wali, 'id_catatan'),
        id_tp: activeTp, id_smt: activeSmt,
        type: Number(b.type ?? 2),
        level: String(b.level ?? '1'),
        tgl: nowTimestamp(),
        id_siswa: b.id_siswa ? Number(b.id_siswa) : null,
        id_kelas: Number(b.id_kelas),
        text: b.text,
        readed: '0', reading: [], jml: 0,
      });
    } else {
      db.kelas_catatan_mapel.unshift({
        id_catatan: nextId(db.kelas_catatan_mapel, 'id_catatan'),
        id_tp: activeTp, id_smt: activeSmt,
        type: Number(b.type ?? 2),
        id_siswa: b.id_siswa ? Number(b.id_siswa) : null,
        id_mapel: Number(b.id_mapel ?? 8),
        id_kelas: Number(b.id_kelas),
        id_guru: Number(b.id_guru ?? 1),
        level: String(b.level ?? '1'),
        tgl: nowTimestamp(),
        text: b.text,
        readed: '0', reading: [], jml: 0,
      });
    }
    saveDb();
    res.json({ kelas_catatan_mapel: db.kelas_catatan_mapel, kelas_catatan_wali: db.kelas_catatan_wali });
  });

  app.post('/api/kelas/struktur', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const idx = db.kelas_struktur.findIndex((s) => s.id_kelas === Number(b.id_kelas));
    if (idx >= 0) db.kelas_struktur[idx] = b;
    else db.kelas_struktur.push(b);
    saveDb();
    res.json(db.kelas_struktur);
  });

  // --- CBT MASTER & CONFIG ---
  app.post('/api/cbt/jenis', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    if (b.id_jenis) {
      const idx = db.cbt_jenis.findIndex((j) => j.id_jenis === Number(b.id_jenis));
      if (idx >= 0) db.cbt_jenis[idx] = { ...db.cbt_jenis[idx], ...b };
    } else {
      db.cbt_jenis.push({ id_jenis: nextId(db.cbt_jenis, 'id_jenis'), nama_jenis: b.nama_jenis, kode_jenis: b.kode_jenis });
    }
    saveDb();
    res.json(db.cbt_jenis);
  });

  app.delete('/api/cbt/jenis/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.cbt_jenis = db.cbt_jenis.filter((j) => j.id_jenis !== Number(req.params.id));
    saveDb();
    res.json(db.cbt_jenis);
  });

  app.post('/api/cbt/sesi', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    if (b.id_sesi) {
      const idx = db.cbt_sesi.findIndex((s) => s.id_sesi === Number(b.id_sesi));
      if (idx >= 0) db.cbt_sesi[idx] = { ...db.cbt_sesi[idx], ...b };
    } else {
      db.cbt_sesi.push({
        id_sesi: nextId(db.cbt_sesi, 'id_sesi'),
        nama_sesi: b.nama_sesi,
        kode_sesi: b.kode_sesi,
        waktu_mulai: b.waktu_mulai,
        waktu_akhir: b.waktu_akhir,
        aktif: Number(b.aktif ?? 1),
      });
    }
    saveDb();
    res.json(db.cbt_sesi);
  });

  app.delete('/api/cbt/sesi/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.cbt_sesi = db.cbt_sesi.filter((s) => s.id_sesi !== Number(req.params.id));
    saveDb();
    res.json(db.cbt_sesi);
  });

  app.post('/api/cbt/ruang', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    if (b.id_ruang) {
      const idx = db.cbt_ruang.findIndex((r) => r.id_ruang === Number(b.id_ruang));
      if (idx >= 0) db.cbt_ruang[idx] = { ...db.cbt_ruang[idx], ...b };
    } else {
      db.cbt_ruang.push({ id_ruang: nextId(db.cbt_ruang, 'id_ruang'), nama_ruang: b.nama_ruang, kode_ruang: b.kode_ruang });
    }
    saveDb();
    res.json(db.cbt_ruang);
  });

  app.delete('/api/cbt/ruang/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.cbt_ruang = db.cbt_ruang.filter((r) => r.id_ruang !== Number(req.params.id));
    saveDb();
    res.json(db.cbt_ruang);
  });

  app.post('/api/cbt/sesi-siswa', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    const { items } = req.body as { items: Array<{ siswa_id: number; kelas_id: number; ruang_id: number; sesi_id: number }> };
    for (const item of items) {
      const idx = db.cbt_sesi_siswa.findIndex((ss) => ss.siswa_id === item.siswa_id && ss.tp_id === activeTp);
      const record = { ...item, tp_id: activeTp, smt_id: activeSmt };
      if (idx >= 0) db.cbt_sesi_siswa[idx] = record;
      else db.cbt_sesi_siswa.push(record);
    }
    saveDb();
    res.json(db.cbt_sesi_siswa);
  });

  app.post('/api/cbt/nomor-peserta', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    const { items } = req.body as { items: Array<{ id_siswa: number; nomor_peserta: string }> };
    for (const item of items) {
      const idx = db.cbt_nomor_peserta.findIndex((n) => n.id_siswa === item.id_siswa && n.id_tp === activeTp);
      if (idx >= 0) db.cbt_nomor_peserta[idx].nomor_peserta = item.nomor_peserta;
      else {
        db.cbt_nomor_peserta.push({
          id_nomor: nextId(db.cbt_nomor_peserta, 'id_nomor'),
          id_siswa: item.id_siswa,
          id_tp: activeTp,
          id_smt: activeSmt,
          nomor_peserta: item.nomor_peserta,
        });
      }
    }
    saveDb();
    res.json(db.cbt_nomor_peserta);
  });

  // --- BANK SOAL & SOAL ---
  app.post('/api/cbt/bank-soal', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    if (b.id_bank) {
      const idx = db.cbt_bank_soal.findIndex((x) => x.id_bank === Number(b.id_bank));
      if (idx >= 0) db.cbt_bank_soal[idx] = { ...db.cbt_bank_soal[idx], ...b, date: nowTimestamp() };
    } else {
      const id_bank = nextId(db.cbt_bank_soal, 'id_bank');
      db.cbt_bank_soal.push({
        id_bank,
        bank_jenis_id: Number(b.bank_jenis_id ?? 3),
        bank_kode: b.bank_kode || `BANK-${id_bank}`,
        bank_level: String(b.bank_level ?? '7'),
        bank_kelas: Array.isArray(b.bank_kelas) ? b.bank_kelas : [1],
        bank_mapel_id: Number(b.bank_mapel_id ?? 8),
        bank_jurusan_id: Number(b.bank_jurusan_id ?? 0),
        bank_guru_id: Number(b.bank_guru_id ?? 1),
        bank_nama: b.bank_nama || b.bank_kode,
        kkm: Number(b.kkm ?? 75),
        jml_soal: Number(b.jml_soal ?? 0),
        jml_esai: Number(b.jml_esai ?? 0),
        tampil_pg: Number(b.tampil_pg ?? 0),
        tampil_esai: Number(b.tampil_esai ?? 0),
        bobot_pg: Number(b.bobot_pg ?? 60),
        bobot_esai: Number(b.bobot_esai ?? 40),
        opsi: Number(b.opsi ?? 4),
        date: nowTimestamp(),
        status: Number(b.status ?? 1),
        soal_agama: b.soal_agama || '-',
        id_tp: activeTp,
        id_smt: activeSmt,
        deskripsi: b.deskripsi || '',
        jml_kompleks: Number(b.jml_kompleks ?? 0),
        tampil_kompleks: Number(b.tampil_kompleks ?? 0),
        bobot_kompleks: Number(b.bobot_kompleks ?? 0),
        jml_jodohkan: Number(b.jml_jodohkan ?? 0),
        tampil_jodohkan: Number(b.tampil_jodohkan ?? 0),
        bobot_jodohkan: Number(b.bobot_jodohkan ?? 0),
        jml_isian: Number(b.jml_isian ?? 0),
        tampil_isian: Number(b.tampil_isian ?? 0),
        bobot_isian: Number(b.bobot_isian ?? 0),
        status_soal: 1,
      });
    }
    saveDb();
    res.json(db.cbt_bank_soal);
  });

  app.delete('/api/cbt/bank-soal/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const id = Number(req.params.id);
    db.cbt_bank_soal = db.cbt_bank_soal.filter((b) => b.id_bank !== id);
    db.cbt_soal = db.cbt_soal.filter((s) => s.bank_id !== id);
    saveDb();
    res.json({ cbt_bank_soal: db.cbt_bank_soal, cbt_soal: db.cbt_soal });
  });

  app.post('/api/cbt/soal', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const nowSec = Math.floor(Date.now() / 1000);
    if (b.id_soal) {
      const idx = db.cbt_soal.findIndex((s) => s.id_soal === Number(b.id_soal));
      if (idx >= 0) db.cbt_soal[idx] = { ...db.cbt_soal[idx], ...b, updated_on: nowSec };
    } else {
      const bank = db.cbt_bank_soal.find((bk) => bk.id_bank === Number(b.bank_id));
      const sameTypeCount = db.cbt_soal.filter((s) => s.bank_id === Number(b.bank_id) && s.jenis === Number(b.jenis)).length;
      db.cbt_soal.push({
        id_soal: nextId(db.cbt_soal, 'id_soal'),
        bank_id: Number(b.bank_id),
        mapel_id: bank?.bank_mapel_id ?? Number(b.mapel_id ?? 8),
        jenis: Number(b.jenis) as 1 | 2 | 3 | 4 | 5,
        nomor_soal: Number(b.nomor_soal ?? sameTypeCount + 1),
        file: b.file ?? null, file1: b.file1 ?? null, tipe_file: b.tipe_file ?? null,
        soal: b.soal,
        opsi_a: b.opsi_a || '', opsi_b: b.opsi_b || '', opsi_c: b.opsi_c || '', opsi_d: b.opsi_d || '', opsi_e: b.opsi_e || '',
        file_a: null, file_b: null, file_c: null, file_d: null, file_e: null,
        jawaban: b.jawaban || '',
        created_on: nowSec, updated_on: nowSec,
        tampilkan: Number(b.tampilkan ?? 1),
        deskripsi: b.deskripsi || '',
        kesulitan: Number(b.kesulitan ?? 2),
        timer: Number(b.timer ?? 0), timer_menit: Number(b.timer_menit ?? 0),
      });
    }
    // Sync counts on bank
    const bank = db.cbt_bank_soal.find((bk) => bk.id_bank === Number(b.bank_id));
    if (bank) {
      const bSoals = db.cbt_soal.filter((s) => s.bank_id === bank.id_bank);
      bank.jml_soal = bSoals.filter((s) => s.jenis === 1).length;
      bank.jml_kompleks = bSoals.filter((s) => s.jenis === 2).length;
      bank.jml_jodohkan = bSoals.filter((s) => s.jenis === 3).length;
      bank.jml_isian = bSoals.filter((s) => s.jenis === 4).length;
      bank.jml_esai = bSoals.filter((s) => s.jenis === 5).length;
      bank.tampil_pg = Math.max(bank.tampil_pg, bank.jml_soal);
      bank.tampil_kompleks = Math.max(bank.tampil_kompleks, bank.jml_kompleks);
      bank.tampil_jodohkan = Math.max(bank.tampil_jodohkan, bank.jml_jodohkan);
      bank.tampil_isian = Math.max(bank.tampil_isian, bank.jml_isian);
      bank.tampil_esai = Math.max(bank.tampil_esai, bank.jml_esai);
    }
    saveDb();
    res.json({ cbt_soal: db.cbt_soal, cbt_bank_soal: db.cbt_bank_soal });
  });

  app.delete('/api/cbt/soal/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.cbt_soal = db.cbt_soal.filter((s) => s.id_soal !== Number(req.params.id));
    saveDb();
    res.json(db.cbt_soal);
  });

  // --- JADWAL UJIAN, TOKEN, PENGAWAS, KOP ---
  app.post('/api/cbt/jadwal', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    if (b.id_jadwal) {
      const idx = db.cbt_jadwal.findIndex((j) => j.id_jadwal === Number(b.id_jadwal));
      if (idx >= 0) db.cbt_jadwal[idx] = { ...db.cbt_jadwal[idx], ...b };
    } else {
      db.cbt_jadwal.push({
        id_jadwal: nextId(db.cbt_jadwal, 'id_jadwal'),
        id_tp: activeTp, id_smt: activeSmt,
        id_bank: Number(b.id_bank),
        id_jenis: Number(b.id_jenis ?? 3),
        tgl_mulai: b.tgl_mulai, tgl_selesai: b.tgl_selesai,
        durasi_ujian: Number(b.durasi_ujian ?? 90),
        pengawas: Array.isArray(b.pengawas) ? b.pengawas : [],
        acak_soal: Number(b.acak_soal ?? 1), acak_opsi: Number(b.acak_opsi ?? 1),
        hasil_tampil: Number(b.hasil_tampil ?? 1), token: Number(b.token ?? 1),
        status: Number(b.status ?? 1), ulang: Number(b.ulang ?? 0),
        reset_login: Number(b.reset_login ?? 0), rekap: 0,
        jam_ke: Number(b.jam_ke ?? 1), jarak: Number(b.jarak ?? 0),
        time_create: nowTimestamp(),
      });
    }
    saveDb();
    res.json(db.cbt_jadwal);
  });

  app.delete('/api/cbt/jadwal/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.cbt_jadwal = db.cbt_jadwal.filter((j) => j.id_jadwal !== Number(req.params.id));
    saveDb();
    res.json(db.cbt_jadwal);
  });

  app.post('/api/cbt/token', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { regenerate, auto, jarak, customToken } = req.body;
    if (regenerate) {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let tok = '';
      for (let i = 0; i < 6; i++) tok += chars[Math.floor(Math.random() * chars.length)];
      db.cbt_token.token = tok;
    } else if (customToken) {
      db.cbt_token.token = String(customToken).toUpperCase().slice(0, 6);
    }
    if (auto !== undefined) db.cbt_token.auto = Number(auto);
    if (jarak !== undefined) db.cbt_token.jarak = Number(jarak);
    db.cbt_token.updated = nowTimestamp();
    saveDb();
    res.json(db.cbt_token);
  });

  app.post('/api/cbt/pengawas', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
    const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
    const id_pengawas = `${b.id_jadwal}-${b.id_ruang}-${b.id_sesi}`;
    const idx = db.cbt_pengawas.findIndex((p) => p.id_pengawas === id_pengawas);
    const item = {
      id_pengawas,
      id_jadwal: Number(b.id_jadwal),
      id_tp: activeTp, id_smt: activeSmt,
      id_ruang: Number(b.id_ruang), id_sesi: Number(b.id_sesi),
      id_guru: Array.isArray(b.id_guru) ? b.id_guru.map(Number) : [],
    };
    if (idx >= 0) db.cbt_pengawas[idx] = item;
    else db.cbt_pengawas.push(item);
    saveDb();
    res.json(db.cbt_pengawas);
  });

  app.post('/api/cbt/kop', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    if (b.jenis === 'kartu') db.cbt_kop_kartu = { ...db.cbt_kop_kartu, ...b };
    else if (b.jenis === 'absensi') db.cbt_kop_absensi = { ...db.cbt_kop_absensi, ...b };
    else if (b.jenis === 'berita') db.cbt_kop_berita = { ...db.cbt_kop_berita, ...b };
    saveDb();
    res.json({
      cbt_kop_kartu: db.cbt_kop_kartu,
      cbt_kop_absensi: db.cbt_kop_absensi,
      cbt_kop_berita: db.cbt_kop_berita,
    });
  });

  // --- PELAKSANAAN UJIAN: STATUS, RESET, KOREKSI, REKAP ---
  app.post('/api/cbt/reset-siswa', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { id_siswa, id_jadwal, mode } = req.body as { id_siswa: number; id_jadwal: number; mode: 'izinkan' | 'reset_waktu' | 'ulangi' };
    const durIdx = db.cbt_durasi_siswa.findIndex((d) => d.id_siswa === id_siswa && d.id_jadwal === id_jadwal);
    if (mode === 'ulangi') {
      if (durIdx >= 0) db.cbt_durasi_siswa.splice(durIdx, 1);
      db.cbt_soal_siswa = db.cbt_soal_siswa.filter((s) => !(s.id_siswa === id_siswa && s.id_jadwal === id_jadwal));
      db.cbt_nilai = db.cbt_nilai.filter((n) => !(n.id_siswa === id_siswa && n.id_jadwal === id_jadwal));
    } else if (durIdx >= 0) {
      db.cbt_durasi_siswa[durIdx].status = 1;
      db.cbt_durasi_siswa[durIdx].reset = mode === 'reset_waktu' ? 1 : 2;
      if (mode === 'reset_waktu') db.cbt_durasi_siswa[durIdx].lama_ujian = '00:00:00';
      db.cbt_durasi_siswa[durIdx].selesai = '';
    }
    db.log_ujian.unshift({
      id_log: nextId(db.log_ujian, 'id_log'),
      log_time: nowTimestamp(),
      id_siswa, id_jadwal, log_type: 3,
      log_desc: `Pengawas/Admin melakukan ${mode}`,
      address: req.ip || '127.0.0.1', agent: 'Admin', device: 'Web', reset: 1, finish_time: '',
    });
    saveDb();
    res.json({
      cbt_durasi_siswa: db.cbt_durasi_siswa,
      cbt_nilai: db.cbt_nilai,
      log_ujian: db.log_ujian,
    });
  });

  app.post('/api/cbt/koreksi', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { id_siswa, id_jadwal, updates } = req.body as {
      id_siswa: number;
      id_jadwal: number;
      updates: Array<{ id_soal_siswa: string; nilai_koreksi: string }>;
    };
    for (const u of updates) {
      const ss = db.cbt_soal_siswa.find((s) => s.id_soal_siswa === u.id_soal_siswa);
      if (ss) {
        ss.nilai_koreksi = String(u.nilai_koreksi);
        ss.nilai_otomatis = 1;
      }
    }
    const nilai = recalculateExamScore(db, id_siswa, id_jadwal);
    saveDb();
    res.json({ nilai, cbt_soal_siswa: db.cbt_soal_siswa, cbt_nilai: db.cbt_nilai });
  });

  app.post('/api/cbt/rekap/:id_jadwal', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const id_jadwal = Number(req.params.id_jadwal);
    const jadwal = db.cbt_jadwal.find((j) => j.id_jadwal === id_jadwal);
    const bank = jadwal ? db.cbt_bank_soal.find((b) => b.id_bank === jadwal.id_bank) : undefined;
    if (!jadwal || !bank) return res.status(404).json({ error: 'Jadwal tidak ditemukan' });

    const tp = db.master_tp.find((t) => t.id_tp === jadwal.id_tp)?.tahun ?? '2022/2023';
    const smt = db.master_smt.find((s) => s.id_smt === jadwal.id_smt)?.smt ?? 'Ganjil';
    const jenis = db.cbt_jenis.find((j) => j.id_jenis === jadwal.id_jenis);
    const mapel = db.master_mapel.find((m) => m.id_mapel === bank.bank_mapel_id);
    const guru = db.master_guru.find((g) => g.id_guru === bank.bank_guru_id);
    const kelasNames = bank.bank_kelas
      .map((kid) => db.master_kelas.find((k) => k.id_kelas === kid)?.nama_kelas)
      .filter(Boolean)
      .join(', ');

    db.cbt_rekap = db.cbt_rekap.filter((r) => r.id_jadwal !== id_jadwal);
    db.cbt_rekap.push({
      id_rekap: nextId(db.cbt_rekap, 'id_rekap'),
      id_tp: jadwal.id_tp, tp, id_smt: jadwal.id_smt, smt,
      id_jadwal, id_jenis: jadwal.id_jenis, kode_jenis: jenis?.kode_jenis ?? 'PAS',
      id_bank: bank.id_bank, bank_kelas: bank.bank_kelas, bank_kode: bank.bank_kode,
      bank_level: Number(bank.bank_level), id_mapel: bank.bank_mapel_id,
      nama_mapel: mapel?.nama_mapel ?? '', kode: mapel?.kode ?? '',
      tgl_mulai: jadwal.tgl_mulai, tgl_selesai: jadwal.tgl_selesai,
      tampil_pg: bank.tampil_pg, tampil_esai: bank.tampil_esai,
      bobot_pg: bank.bobot_pg, bobot_esai: bank.bobot_esai,
      id_guru: bank.bank_guru_id, nama_guru: guru?.nama_guru ?? '',
      nama_kelas: kelasNames,
    });

    db.cbt_rekap_nilai = db.cbt_rekap_nilai.filter((rn) => rn.id_jadwal !== id_jadwal);
    const nilaiList = db.cbt_nilai.filter((n) => n.id_jadwal === id_jadwal);
    for (const n of nilaiList) {
      const siswa = db.master_siswa.find((s) => s.id_siswa === n.id_siswa);
      const ks = db.kelas_siswa.find((k) => k.id_siswa === n.id_siswa && k.id_tp === jadwal.id_tp);
      const kelas = db.master_kelas.find((c) => c.id_kelas === ks?.id_kelas);
      const dur = db.cbt_durasi_siswa.find((d) => d.id_siswa === n.id_siswa && d.id_jadwal === id_jadwal);
      const nop = db.cbt_nomor_peserta.find((np) => np.id_siswa === n.id_siswa && np.id_tp === jadwal.id_tp);
      const total =
        Number(n.pg_nilai) +
        Number(n.kompleks_nilai) +
        Number(n.jodohkan_nilai) +
        Number(n.isian_nilai) +
        Number(n.essai_nilai);
      db.cbt_rekap_nilai.push({
        id_rekap_nilai: nextId(db.cbt_rekap_nilai, 'id_rekap_nilai'),
        id_jadwal, id_tp: jadwal.id_tp, tp, id_smt: jadwal.id_smt, smt,
        id_jenis: jadwal.id_jenis, kode_jenis: jenis?.kode_jenis ?? 'PAS',
        id_bank: bank.id_bank, id_mapel: bank.bank_mapel_id, id_siswa: n.id_siswa,
        id_kelas: kelas?.id_kelas ?? 0, kelas: kelas?.nama_kelas ?? '-',
        mulai: dur?.mulai ?? '', selesai: dur?.selesai ?? '', durasi: dur?.lama_ujian ?? '00:00:00',
        bobot_pg: bank.bobot_pg, nilai_pg: n.pg_nilai,
        bobot_esai: bank.bobot_esai, nilai_esai: n.essai_nilai,
        kompleks_nilai: n.kompleks_nilai, jodohkan_nilai: n.jodohkan_nilai, isian_nilai: n.isian_nilai,
        total_nilai: total.toFixed(2),
        id_guru: bank.bank_guru_id, nama_siswa: siswa?.nama ?? '', no_peserta: nop?.nomor_peserta ?? '-',
        time_create: nowTimestamp(),
      });
    }
    jadwal.rekap = 1;
    saveDb();
    res.json({ cbt_rekap: db.cbt_rekap, cbt_rekap_nilai: db.cbt_rekap_nilai, cbt_jadwal: db.cbt_jadwal });
  });

  // --- PORTAL SISWA: UJIAN ENGINE ---
  app.post('/api/siswa/ujian/start', (req, res) => {
    const meta = getClientSession(req);
    if (!meta) return res.status(401).json({ error: 'Unauthorized' });
    const db = getDb();
    const { id_siswa, id_jadwal, token } = req.body as { id_siswa: number; id_jadwal: number; token?: string };
    const jadwal = db.cbt_jadwal.find((j) => j.id_jadwal === id_jadwal);
    if (!jadwal) return res.status(404).json({ error: 'Jadwal ujian tidak ditemukan.' });
    const bank = db.cbt_bank_soal.find((b) => b.id_bank === jadwal.id_bank);
    if (!bank) return res.status(404).json({ error: 'Bank soal tidak ditemukan.' });

    if (jadwal.token === 1) {
      if (!token || token.trim().toUpperCase() !== db.cbt_token.token.toUpperCase()) {
        return res.status(400).json({ error: 'Token ujian tidak valid. Silakan periksa kembali token dari pengawas.' });
      }
    }

    let durasi = db.cbt_durasi_siswa.find((d) => d.id_siswa === id_siswa && d.id_jadwal === id_jadwal);
    if (durasi && durasi.status === 2 && jadwal.ulang === 0) {
      return res.status(400).json({ error: 'Anda sudah menyelesaikan ujian ini.' });
    }

    if (!durasi || (durasi.status === 2 && jadwal.ulang === 1)) {
      if (durasi && jadwal.ulang === 1) {
        db.cbt_durasi_siswa = db.cbt_durasi_siswa.filter((d) => !(d.id_siswa === id_siswa && d.id_jadwal === id_jadwal));
        db.cbt_soal_siswa = db.cbt_soal_siswa.filter((s) => !(s.id_siswa === id_siswa && s.id_jadwal === id_jadwal));
      }
      durasi = {
        id_durasi: nextId(db.cbt_durasi_siswa, 'id_durasi'),
        id_siswa, id_jadwal, status: 1,
        lama_ujian: '00:00:00', mulai: nowTimestamp(), selesai: '', reset: 0, time_create: nowTimestamp(),
      };
      db.cbt_durasi_siswa.push(durasi);
    } else if (durasi.status === 0) {
      durasi.status = 1;
      durasi.mulai = nowTimestamp();
    }

    // Generate cbt_soal_siswa if not created yet
    let soalSiswa = db.cbt_soal_siswa.filter((s) => s.id_siswa === id_siswa && s.id_jadwal === id_jadwal);
    if (soalSiswa.length === 0) {
      const bankSoals = db.cbt_soal.filter((s) => s.bank_id === bank.id_bank && s.tampilkan === 1);
      const pg = (jadwal.acak_soal ? shuffle(bankSoals.filter((s) => s.jenis === 1)) : bankSoals.filter((s) => s.jenis === 1)).slice(0, bank.tampil_pg || 999);
      const komp = (jadwal.acak_soal ? shuffle(bankSoals.filter((s) => s.jenis === 2)) : bankSoals.filter((s) => s.jenis === 2)).slice(0, bank.tampil_kompleks || 999);
      const jod = (jadwal.acak_soal ? shuffle(bankSoals.filter((s) => s.jenis === 3)) : bankSoals.filter((s) => s.jenis === 3)).slice(0, bank.tampil_jodohkan || 999);
      const isi = (jadwal.acak_soal ? shuffle(bankSoals.filter((s) => s.jenis === 4)) : bankSoals.filter((s) => s.jenis === 4)).slice(0, bank.tampil_isian || 999);
      const esai = (jadwal.acak_soal ? shuffle(bankSoals.filter((s) => s.jenis === 5)) : bankSoals.filter((s) => s.jenis === 5)).slice(0, bank.tampil_esai || 999);

      const ordered = [...pg, ...komp, ...jod, ...isi, ...esai];
      const baseLetters = bank.opsi === 5 ? ['A', 'B', 'C', 'D', 'E'] : bank.opsi === 3 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];

      ordered.forEach((soal, idx) => {
        const aliasLetters = jadwal.acak_opsi && soal.jenis === 1 ? shuffle(baseLetters) : baseLetters;
        const ss: CbtSoalSiswa = {
          id_soal_siswa: `${id_siswa}-${id_jadwal}-${soal.id_soal}`,
          id_bank: bank.id_bank,
          id_jadwal,
          id_soal: soal.id_soal,
          id_siswa,
          jenis_soal: soal.jenis,
          no_soal_alias: idx + 1,
          opsi_alias_a: aliasLetters[0] || '',
          opsi_alias_b: aliasLetters[1] || '',
          opsi_alias_c: aliasLetters[2] || '',
          opsi_alias_d: aliasLetters[3] || '',
          opsi_alias_e: aliasLetters[4] || '',
          jawaban_alias: '',
          jawaban_siswa: '',
          jawaban_benar: soal.jawaban,
          point_essai: 0,
          soal_end: 0,
          point_soal: '0',
          nilai_koreksi: '0',
          nilai_otomatis: 0,
          time_create: nowTimestamp(),
        };
        db.cbt_soal_siswa.push(ss);
      });
      soalSiswa = db.cbt_soal_siswa.filter((s) => s.id_siswa === id_siswa && s.id_jadwal === id_jadwal);
    }

    db.log_ujian.unshift({
      id_log: nextId(db.log_ujian, 'id_log'),
      log_time: nowTimestamp(),
      id_siswa, id_jadwal, log_type: 1,
      log_desc: `Memulai ujian ${bank.bank_kode}`,
      address: req.ip || '127.0.0.1', agent: 'Browser', device: 'Web', reset: 0, finish_time: '',
    });
    saveDb();

    const soalMap = new Map(db.cbt_soal.map((s) => [s.id_soal, s]));
    const items = soalSiswa
      .sort((a, b) => a.no_soal_alias - b.no_soal_alias)
      .map((ss) => {
        const s = soalMap.get(ss.id_soal)!;
        return {
          ...ss,
          soal_html: s?.soal ?? '',
          opsi_a: s?.opsi_a ?? '',
          opsi_b: s?.opsi_b ?? '',
          opsi_c: s?.opsi_c ?? '',
          opsi_d: s?.opsi_d ?? '',
          opsi_e: s?.opsi_e ?? '',
          jodohkan_data: s?.jenis === 3 ? JSON.parse(s.jawaban || '{}') : null,
        };
      });

    res.json({ durasi, jadwal, bank, items });
  });

  app.post('/api/siswa/ujian/answer', (req, res) => {
    const meta = getClientSession(req);
    if (!meta) return res.status(401).json({ error: 'Unauthorized' });
    const db = getDb();
    const { id_soal_siswa, jawaban_siswa, jawaban_alias, soal_end, lama_ujian, id_siswa, id_jadwal } = req.body;
    const ss = db.cbt_soal_siswa.find((s) => s.id_soal_siswa === id_soal_siswa);
    if (ss) {
      if (jawaban_siswa !== undefined) ss.jawaban_siswa = String(jawaban_siswa);
      if (jawaban_alias !== undefined) ss.jawaban_alias = String(jawaban_alias);
      if (soal_end !== undefined) ss.soal_end = Number(soal_end);
      ss.time_create = nowTimestamp();
    }
    if (lama_ujian && id_siswa && id_jadwal) {
      const dur = db.cbt_durasi_siswa.find((d) => d.id_siswa === Number(id_siswa) && d.id_jadwal === Number(id_jadwal));
      if (dur) dur.lama_ujian = lama_ujian;
    }
    saveDb();
    res.json({ ok: true, ss });
  });

  app.post('/api/siswa/ujian/finish', (req, res) => {
    const meta = getClientSession(req);
    if (!meta) return res.status(401).json({ error: 'Unauthorized' });
    const db = getDb();
    const { id_siswa, id_jadwal, lama_ujian } = req.body as { id_siswa: number; id_jadwal: number; lama_ujian?: string };
    const dur = db.cbt_durasi_siswa.find((d) => d.id_siswa === id_siswa && d.id_jadwal === id_jadwal);
    if (dur) {
      dur.status = 2;
      dur.selesai = nowTimestamp();
      if (lama_ujian) dur.lama_ujian = lama_ujian;
    }
    const nilai = recalculateExamScore(db, id_siswa, id_jadwal);
    db.log_ujian.unshift({
      id_log: nextId(db.log_ujian, 'id_log'),
      log_time: nowTimestamp(),
      id_siswa, id_jadwal, log_type: 2,
      log_desc: 'Menyelesaikan ujian',
      address: req.ip || '127.0.0.1', agent: 'Browser', device: 'Web', reset: 0, finish_time: nowTimestamp(),
    });
    saveDb();
    res.json({ durasi: dur, nilai });
  });

  // --- RAPOR & BUKU INDUK ---
  app.post('/api/rapor/setting', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const idx = db.rapor_admin_setting.findIndex((s) => s.id_tp === b.id_tp && s.id_smt === b.id_smt);
    if (idx >= 0) db.rapor_admin_setting[idx] = { ...db.rapor_admin_setting[idx], ...b };
    else db.rapor_admin_setting.push({ ...b, id_setting: nextId(db.rapor_admin_setting, 'id_setting') });
    saveDb();
    res.json(db.rapor_admin_setting);
  });

  app.post('/api/rapor/kkm', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const idx = db.rapor_kkm.findIndex(
      (k) => k.id_kelas === Number(b.id_kelas) && k.id_mapel === Number(b.id_mapel) && k.id_tp === Number(b.id_tp) && k.id_smt === Number(b.id_smt)
    );
    if (idx >= 0) db.rapor_kkm[idx] = { ...db.rapor_kkm[idx], ...b };
    else db.rapor_kkm.push({ ...b, id_kkm: nextId(db.rapor_kkm, 'id_kkm') });
    saveDb();
    res.json(db.rapor_kkm);
  });

  app.post('/api/rapor/kikd', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    if (b.id_kikd) {
      const idx = db.rapor_kikd.findIndex((k) => k.id_kikd === Number(b.id_kikd));
      if (idx >= 0) db.rapor_kikd[idx] = { ...db.rapor_kikd[idx], ...b };
    } else {
      db.rapor_kikd.push({ ...b, id_kikd: nextId(db.rapor_kikd, 'id_kikd') });
    }
    saveDb();
    res.json(db.rapor_kikd);
  });

  app.post('/api/rapor/nilai', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { type, item } = req.body;
    if (type === 'harian') {
      const idx = db.rapor_nilai_harian.findIndex(
        (n) => n.id_siswa === item.id_siswa && n.id_mapel === item.id_mapel && n.id_tp === item.id_tp && n.id_smt === item.id_smt
      );
      if (idx >= 0) db.rapor_nilai_harian[idx] = { ...db.rapor_nilai_harian[idx], ...item };
      else db.rapor_nilai_harian.push({ ...item, id_nilai_harian: nextId(db.rapor_nilai_harian, 'id_nilai_harian') });
    } else if (type === 'pts') {
      const idx = db.rapor_nilai_pts.findIndex(
        (n) => n.id_siswa === item.id_siswa && n.id_mapel === item.id_mapel && n.id_tp === item.id_tp && n.id_smt === item.id_smt
      );
      if (idx >= 0) db.rapor_nilai_pts[idx] = { ...db.rapor_nilai_pts[idx], ...item };
      else db.rapor_nilai_pts.push({ ...item, id_nilai_pts: nextId(db.rapor_nilai_pts, 'id_nilai_pts') });
    } else if (type === 'akhir') {
      const idx = db.rapor_nilai_akhir.findIndex(
        (n) => n.id_siswa === item.id_siswa && n.id_mapel === item.id_mapel && n.id_tp === item.id_tp && n.id_smt === item.id_smt
      );
      if (idx >= 0) db.rapor_nilai_akhir[idx] = { ...db.rapor_nilai_akhir[idx], ...item };
      else db.rapor_nilai_akhir.push({ ...item, id_nilai_akhir: nextId(db.rapor_nilai_akhir, 'id_nilai_akhir') });
    } else if (type === 'ekstra') {
      const idx = db.rapor_nilai_ekstra.findIndex(
        (n) => n.id_siswa === item.id_siswa && n.id_ekstra === item.id_ekstra && n.id_tp === item.id_tp && n.id_smt === item.id_smt
      );
      if (idx >= 0) db.rapor_nilai_ekstra[idx] = { ...db.rapor_nilai_ekstra[idx], ...item };
      else db.rapor_nilai_ekstra.push({ ...item, id_nilai_ekstra: nextId(db.rapor_nilai_ekstra, 'id_nilai_ekstra') });
    }
    saveDb();
    res.json({
      rapor_nilai_harian: db.rapor_nilai_harian,
      rapor_nilai_pts: db.rapor_nilai_pts,
      rapor_nilai_akhir: db.rapor_nilai_akhir,
      rapor_nilai_ekstra: db.rapor_nilai_ekstra,
    });
  });

  app.post('/api/rapor/wali-input', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { kind, item } = req.body;
    if (kind === 'sikap') {
      const idx = db.rapor_nilai_sikap.findIndex(
        (s) => s.id_siswa === item.id_siswa && s.jenis === item.jenis && s.id_tp === item.id_tp && s.id_smt === item.id_smt
      );
      if (idx >= 0) db.rapor_nilai_sikap[idx] = { ...db.rapor_nilai_sikap[idx], ...item };
      else db.rapor_nilai_sikap.push({ ...item, id_nilai_sikap: nextId(db.rapor_nilai_sikap, 'id_nilai_sikap') });
    } else if (kind === 'prestasi') {
      const idx = db.rapor_prestasi.findIndex(
        (p) => p.id_siswa === item.id_siswa && p.id_tp === item.id_tp && p.id_smt === item.id_smt
      );
      if (idx >= 0) db.rapor_prestasi[idx] = { ...db.rapor_prestasi[idx], ...item };
      else db.rapor_prestasi.push({ ...item, id_ranking: nextId(db.rapor_prestasi, 'id_ranking') });
    } else if (kind === 'fisik') {
      const idx = db.rapor_fisik.findIndex(
        (f) => f.id_siswa === item.id_siswa && f.id_tp === item.id_tp && f.id_smt === item.id_smt
      );
      if (idx >= 0) db.rapor_fisik[idx] = { ...db.rapor_fisik[idx], ...item };
      else db.rapor_fisik.push({ ...item, id_fisik: nextId(db.rapor_fisik, 'id_fisik') });
    } else if (kind === 'catatan') {
      const idx = db.rapor_catatan_wali.findIndex(
        (c) => c.id_siswa === item.id_siswa && c.id_tp === item.id_tp && c.id_smt === item.id_smt
      );
      if (idx >= 0) db.rapor_catatan_wali[idx] = { ...db.rapor_catatan_wali[idx], ...item };
      else db.rapor_catatan_wali.push({ ...item, id_catatan_wali: nextId(db.rapor_catatan_wali, 'id_catatan_wali') });
    } else if (kind === 'naik') {
      const idx = db.rapor_naik.findIndex(
        (n) => n.id_siswa === item.id_siswa && n.id_tp === item.id_tp && n.id_smt === item.id_smt
      );
      if (idx >= 0) db.rapor_naik[idx] = { ...db.rapor_naik[idx], ...item };
      else db.rapor_naik.push({ ...item, id_naik: nextId(db.rapor_naik, 'id_naik') });
    }
    saveDb();
    res.json({
      rapor_nilai_sikap: db.rapor_nilai_sikap,
      rapor_prestasi: db.rapor_prestasi,
      rapor_fisik: db.rapor_fisik,
      rapor_catatan_wali: db.rapor_catatan_wali,
      rapor_naik: db.rapor_naik,
    });
  });

  app.post('/api/buku-induk', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const b = req.body;
    const idx = db.buku_induk.findIndex((i) => i.id_siswa === Number(b.id_siswa));
    if (idx >= 0) db.buku_induk[idx] = { ...db.buku_induk[idx], ...b };
    else db.buku_induk.push({ ...b, id_siswa: b.id_siswa ? Number(b.id_siswa) : nextId(db.buku_induk, 'id_siswa') });
    saveDb();
    res.json(db.buku_induk);
  });

  // --- PENGUMUMAN & RUNNING TEXT ---
  app.post('/api/pengumuman', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { text, kepada } = req.body;
    db.post.unshift({
      id_post: nextId(db.post, 'id_post'),
      dari: meta.userId,
      dari_group: meta.role === 'admin' ? 1 : 2,
      kepada: kepada || 'all',
      text,
      tanggal: nowTimestamp(),
      updated: nowTimestamp(),
    });
    saveDb();
    res.json(db.post);
  });

  app.delete('/api/pengumuman/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role === 'siswa') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const id = Number(req.params.id);
    db.post = db.post.filter((p) => p.id_post !== id);
    db.post_comments = db.post_comments.filter((c) => c.id_post !== id);
    saveDb();
    res.json(db.post);
  });

  app.post('/api/pengumuman/comment', (req, res) => {
    const meta = getClientSession(req);
    if (!meta) return res.status(401).json({ error: 'Unauthorized' });
    const db = getDb();
    const { id_post, text } = req.body;
    db.post_comments.push({
      id_comment: nextId(db.post_comments, 'id_comment'),
      id_post: Number(id_post),
      dari: meta.userId,
      dari_group: meta.role === 'admin' ? 1 : meta.role === 'guru' ? 2 : 3,
      text,
      tanggal: nowTimestamp(),
      type: '1',
    });
    saveDb();
    res.json(db.post_comments);
  });

  app.post('/api/running-text', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { text } = req.body;
    if (db.running_text.length > 0) db.running_text[0].text = text;
    else db.running_text.push({ id_text: 1, text });
    saveDb();
    res.json(db.running_text);
  });

  // --- PENGATURAN, USERS & DATABASE MANAGER ---
  app.post('/api/settings', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    db.setting = { ...db.setting, ...req.body };
    saveDb();
    res.json(db.setting);
  });

  app.post('/api/users/toggle-active/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const user = db.users.find((u) => u.id === Number(req.params.id));
    if (user) {
      user.active = user.active === 1 ? 0 : 1;
      saveDb();
    }
    res.json(db.users.map(({ password_hash: _p, ...u }) => u));
  });

  app.post('/api/users/reset-password/:id', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const user = db.users.find((u) => u.id === Number(req.params.id));
    const { password } = req.body as { password: string };
    if (user && password) {
      user.password_hash = bcrypt.hashSync(password, 8);
      saveDb();
    }
    res.json({ ok: true });
  });

  app.post('/api/users/create-admin', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { username, nama_lengkap, email, password } = req.body;
    const id = nextId(db.users, 'id');
    db.users.push({
      id,
      username,
      email: email || `${username}@garudacbt.sch.id`,
      password_hash: bcrypt.hashSync(password || 'admin123', 8),
      first_name: nama_lengkap,
      last_name: '',
      company: db.setting.sekolah,
      phone: '',
      active: 1,
      created_on: Math.floor(Date.now() / 1000),
      last_login: null,
    });
    db.users_groups.push({ id: nextId(db.users_groups, 'id'), user_id: id, group_id: 1 });
    db.users_profile.push({ id_user: id, nama_lengkap, jabatan: 'Administrator', level_access: 1, foto: '/garuda/profiles/user.jpg' });
    saveDb();
    res.json(db.users.map(({ password_hash: _p, ...u }) => u));
  });

  app.get('/api/db/backup', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    res.setHeader('Content-Disposition', 'attachment; filename="garudacbt-backup.json"');
    res.json(db);
  });

  app.get('/api/db/backup-sql', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const sql = generateSqlBackup(getDb());
    res.setHeader('Content-Type', 'application/sql');
    res.setHeader('Content-Disposition', 'attachment; filename="garudacbt-backup.sql"');
    res.send(sql);
  });

  app.post('/api/db/restore', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const payload = req.body as GarudaDatabase;
    if (!payload || !payload.setting || !Array.isArray(payload.master_mapel)) {
      return res.status(400).json({ error: 'Format file backup JSON GarudaCBT tidak valid.' });
    }
    const next = replaceDb(payload);
    res.json({ ok: true, db: { ...next, users: next.users.map(({ password_hash: _p, ...u }) => u) } });
  });

  app.post('/api/db/reset', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const next = resetDb();
    res.json({ ok: true, db: { ...next, users: next.users.map(({ password_hash: _p, ...u }) => u) } });
  });

  app.post('/api/db/clear-table', (req, res) => {
    const meta = getClientSession(req);
    if (!meta || meta.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    const db = getDb();
    const { table } = req.body as { table: keyof GarudaDatabase };
    if (Array.isArray(db[table])) {
      (db[table] as unknown[]).length = 0;
      saveDb();
      return res.json({ ok: true });
    }
    return res.status(400).json({ error: 'Tabel tidak dapat dikosongkan.' });
  });

  // --- VITE / STATIC FRONTEND ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GarudaCBT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
